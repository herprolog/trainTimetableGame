/**
 * simulation.js - 41駅・単線複線ハイブリッド運行シミュレーション
 * 衝突検知・折り返し/接続伝播・現在時刻突発遅延・スコア算出・複数スジ仮調整確定
 */
window.TrainGame = window.TrainGame || {};

(function(TG) {
  'use strict';

  class Simulation {
    get currentDifficulty() {
      return TG.CONFIG.currentDifficulty;
    }

    constructor() {
      this.reset();
    }

    reset() {
      this.currentTime = TG.CONFIG.START_TIME;
      this.timeScale = 1;
      this.trains = [];
      this.generatedCycles = new Set();
      this.eventLogs = [];
      this.incidentsCount = 0;
      this.totalDelaySeconds = 0;

      // スコア用統計
      this.delayEventCount = 0;
      this.externalDelaySeconds = 0;
      // ゲーム開始から30秒間は遅延イベントを発生させない
      this.delayEventStartTime = TG.CONFIG.START_TIME + 30;

      // 最初の遅延イベントはゲーム開始30秒後から抽選可能
      this.nextEventTime = this.delayEventStartTime;

      this.isGameOver = false;
      this.gameOverReason = null; // 'collision' | 'mission_complete'
      this.collisionDetail = '';

      // 衝突・支障検知リスト
      this.conflicts = [];
      this.lastConflictCount = 0;

      // ミッション参考時刻 (4時間: エンドレス継続も可能だが参考区切り)
      this.missionEndTime = TG.CONFIG.START_TIME + 4 * 3600;

      // 初期サイクル (0, 1, 2, 3 = 4時間分) を生成
      for (let c = 0; c <= 3; c++) {
        this.spawnCycleTrains(c);
      }
      this.linkAllTrains();
    }

    changeDifficulty(diff) {
      if (TG.CONFIG.setDifficulty(diff)) {
        this.reset();
        this.addLog('info', `難易度を [${TG.CONFIG.DIFFICULTIES[diff].name}] に変更しました (${TG.CONFIG.BASE_CYCLE_TRAINS.length}本/時)`);
        return true;
      }
      return false;
    }

    addLog(type, message) {
      const timeStr = TG.formatTime(this.currentTime);
      const logEntry = {
        time: timeStr,
        type: type,
        message: message,
        id: Date.now() + Math.random()
      };
      this.eventLogs.unshift(logEntry);
      if (this.eventLogs.length > 80) this.eventLogs.pop();

      if (TG.UI && TG.UI.onNewLog) {
        TG.UI.onNewLog(logEntry);
      }
    }

    getTrainById(id) {
      return this.trains.find(t => t.id === id) || null;
    }

    getPendingDraftTrains() {
      return this.trains.filter(t => t.hasPendingDraft());
    }

    commitAllDrafts() {
      const pending = this.getPendingDraftTrains();
      if (pending.length === 0) return 0;
      pending.forEach(t => t.commitPendingShift());
      this.propagateLinkedSchedules(false);
      this.conflicts = this.detectConflicts();
      this.addLog('info', `✓ ${pending.length}本のダイヤ仮調整を確定しました`);
      return pending.length;
    }

    rollbackAllDrafts() {
      const pending = this.getPendingDraftTrains();
      pending.forEach(t => t.rollbackPendingShift());
      this.conflicts = this.detectConflicts();
      if (pending.length > 0) {
        this.addLog('info', `✕ ${pending.length}本の仮調整を取り消しました`);
      }
      return pending.length;
    }

    // 番線の占有チェック
    getOccupiedPlatform(platformId, excludingTrainId = null) {
      return this.trains.find(t =>
        t.id !== excludingTrainId &&
        !t.isFinished() &&
        t.isAtStation &&
        t.getCurrentStop() &&
        !t.getCurrentStop().cancelled &&
        t.getTargetTrack(t.getCurrentStop().stationId) === platformId
      );
    }

    // 2駅間の単線区間に在線している列車を取得
    getTrainInSingleTrackSection(stA_dist, stB_dist, excludingTrainId = null) {
      const minD = Math.min(stA_dist, stB_dist);
      const maxD = Math.max(stA_dist, stB_dist);

      return this.trains.find(t =>
        t.id !== excludingTrainId &&
        !t.isFinished() &&
        !t.isAtStation &&
        t.distance > minD + 0.05 &&
        t.distance < maxD - 0.05
      );
    }

    spawnCycleTrains(cycleIndex) {
      if (this.generatedCycles.has(cycleIndex)) return;
      this.generatedCycles.add(cycleIndex);

      const cycleDefs = TG.CONFIG.generateCycleTrains(cycleIndex);
      cycleDefs.forEach(def => {
        this.trains.push(new TG.Train(def));
      });
    }

    linkAllTrains() {
      const byId = new Map();
      this.trains.forEach(t => {
        t.incomingConnections = [];
        byId.set(t.id, t);
      });

      this.trains.forEach(t => {
        if (t.turnaroundTrainId) {
          const nextT = byId.get(t.turnaroundTrainId);
          if (nextT) {
            nextT.previousTrainId = t.id;
          }
        }
        if (t.connections && t.connections.length > 0) {
          t.connections.forEach(c => {
            const targetT = byId.get(c.targetTrainId);
            if (targetT) {
              targetT.incomingConnections.push({
                fromTrainId: t.id,
                stationId: c.stationId,
                minConnectTime: c.minConnectTime || 30
              });
            }
          });
        }
      });
    }

    ensureUpcomingCycles() {
      const currentCycle = Math.floor((this.currentTime - TG.CONFIG.START_TIME) / TG.CONFIG.CYCLE_DURATION);
      const targetCycle = currentCycle + 3;
      let added = false;

      for (let c = 0; c <= targetCycle; c++) {
        if (!this.generatedCycles.has(c)) {
          this.spawnCycleTrains(c);
          added = true;
        }
      }
      if (added) {
        this.linkAllTrains();
      }
    }

    // ================================================================
    // 折り返し・接続のスケジュール伝播
    // ================================================================
    propagateLinkedSchedules(useDraftMode = true) {
      const byId = new Map();
      this.trains.forEach(t => byId.set(t.id, t));

      for (let pass = 0; pass < 3; pass++) {
        let changed = false;

        for (const trainA of this.trains) {
          if (trainA.isFullyCancelled()) continue;

          // 1. 折り返し伝播 (trainA -> trainB)
          if (trainA.turnaroundTrainId) {
            const trainB = byId.get(trainA.turnaroundTrainId);
            if (trainB && !trainB.isFullyCancelled() && trainB.status === 'scheduled') {
              const activeA = trainA.getActiveStops();
              const activeB = trainB.getActiveStops();
              if (activeA.length > 0 && activeB.length > 0) {
                const lastA = activeA[activeA.length - 1];
                const firstB = activeB[0];
                if (lastA.stationId === firstB.stationId) {
                  const arrA = lastA.arr > 0 ? lastA.arr : lastA.dep;
                  const depB = firstB.dep > 0 ? firstB.dep : firstB.arr;
                  const reqDepB = arrA + trainB.minTurnaroundTime;

                  if (reqDepB > depB + 1) {
                    const firstBIdx = trainB.getEffectiveStops().findIndex(s => s.stationId === firstB.stationId);
                    if (firstBIdx >= 0) {
                      const useDraft = useDraftMode && (trainA.hasPendingDraft() || trainB.hasPendingDraft());
                      if (useDraft) {
                        const draft = trainB.ensureDraft();
                        trainB.propagateSchedule(draft, firstBIdx, reqDepB, 'isDraftModified');
                      } else {
                        trainB.propagateSchedule(trainB.stops, firstBIdx, reqDepB, 'isDelayed');
                        trainB.recalcDelaySeconds();
                      }
                      changed = true;
                    }
                  }
                }
              }
            }
          }

          // 2. 接続伝播 (trainA -> trainB at stationId)
          if (trainA.connections && trainA.connections.length > 0) {
            for (const conn of trainA.connections) {
              const trainB = byId.get(conn.targetTrainId);
              if (!trainB || trainB.isFullyCancelled()) continue;
              if (trainB.brokenConnections && trainB.brokenConnections[conn.stationId]) continue;

              const stopsA = trainA.getEffectiveStops();
              const stopsB = trainB.getEffectiveStops();
              const stopA = stopsA.find(s => s.stationId === conn.stationId && !s.cancelled && !s.pass);
              const stopBIdx = stopsB.findIndex(s => s.stationId === conn.stationId && !s.cancelled && !s.pass);

              if (stopA && stopBIdx >= 0 && stopBIdx >= trainB.currentStopIdx) {
                const stopB = stopsB[stopBIdx];
                if (stopBIdx === trainB.currentStopIdx && trainB.status === 'running') continue;

                const arrA = stopA.arr > 0 ? stopA.arr : stopA.dep;
                const depB = stopB.dep > 0 ? stopB.dep : stopB.arr;
                const reqDepB = arrA + (conn.minConnectTime || 30);

                if (depB > 0 && reqDepB > depB + 1) {
                  const useDraft = useDraftMode && (trainA.hasPendingDraft() || trainB.hasPendingDraft());
                  if (useDraft) {
                    const draft = trainB.ensureDraft();
                    trainB.propagateSchedule(draft, stopBIdx, reqDepB, 'isDraftModified');
                  } else {
                    trainB.propagateSchedule(trainB.stops, stopBIdx, reqDepB, 'isDelayed');
                    trainB.recalcDelaySeconds();
                  }
                  changed = true;
                }
              }
            }
          }
        }

        if (!changed) break;
      }
    }

    // ================================================================
    // 物理ブロック区間ベースの衝突・支障検知
    // ================================================================
    getSectionRunInterval(train, distA, distB) {
      const stops = train.getEffectiveStops();
      const minD = Math.min(distA, distB);
      const maxD = Math.max(distA, distB);

      for (let i = 0; i < stops.length - 1; i++) {
        const s1 = stops[i];
        const s2 = stops[i + 1];
        if (s1.cancelled || s2.cancelled) continue;

        const st1 = TG.getStation(s1.stationId);
        const st2 = TG.getStation(s2.stationId);
        if (!st1 || !st2) continue;

        const d1 = st1.distance;
        const d2 = st2.distance;

        if (Math.min(d1, d2) <= minD + 0.01 && Math.max(d1, d2) >= maxD - 0.01) {
          const tDep1 = s1.dep > 0 ? s1.dep : s1.arr;
          const tArr2 = s2.arr > 0 ? s2.arr : s2.dep;
          if (!tDep1 || !tArr2 || tArr2 <= tDep1) continue;

          const rA = (distA - d1) / (d2 - d1);
          const rB = (distB - d1) / (d2 - d1);
          const tA = tDep1 + rA * (tArr2 - tDep1);
          const tB = tDep1 + rB * (tArr2 - tDep1);

          return {
            start: Math.min(tA, tB),
            end: Math.max(tA, tB),
            segmentIdx: i
          };
        }
      }
      return null;
    }

    detectConflicts() {
      const conflicts = [];
      const activeTrains = this.trains.filter(t => !t.isFinished() && !t.isFullyCancelled());

      // 1. 単線区間の物理ブロック正面衝突チェック (熱海 index 20 〜 下田 index 40)
      const singleStations = TG.CONFIG.STATIONS.slice(20);

      for (let sIdx = 0; sIdx < singleStations.length - 1; sIdx++) {
        const stA = singleStations[sIdx];
        const stB = singleStations[sIdx + 1];
        const downs = [];
        const ups = [];

        activeTrains.forEach(t => {
          const iv = this.getSectionRunInterval(t, stA.distance, stB.distance);
          if (iv) {
            if (t.direction === 'down') downs.push({ t, iv });
            else ups.push({ t, iv });
          }
        });

        downs.forEach(d => {
          ups.forEach(u => {
            if (Math.max(d.iv.start, u.iv.start) < Math.min(d.iv.end, u.iv.end)) {
              conflicts.push({
                type: 'head_on',
                severity: 'critical',
                title: `単線正面衝突警告: ${stA.name}〜${stB.name}間`,
                desc: `${d.t.name} と ${u.t.name} が単線駅間で正面衝突する進路です！`,
                trainAId: d.t.id,
                trainBId: u.t.id,
                trainAName: d.t.name,
                trainBName: u.t.name,
                stationAId: stA.id,
                stationBId: stB.id,
                stationAName: stA.name,
                stationBName: stB.name,
                time: (Math.max(d.iv.start, u.iv.start) + Math.min(d.iv.end, u.iv.end)) / 2,
                dist: (stA.distance + stB.distance) / 2,
                segmentA: { trainId: d.t.id, stopIdx: d.iv.segmentIdx },
                segmentB: { trainId: u.t.id, stopIdx: u.iv.segmentIdx }
              });
            }
          });
        });
      }

      // 2. 同一方向の追突・追い抜き違反チェック
      for (let i = 0; i < activeTrains.length; i++) {
        const tA = activeTrains[i];
        const stopsA = tA.getEffectiveStops();

        for (let j = i + 1; j < activeTrains.length; j++) {
          const tB = activeTrains[j];
          if (tA.direction !== tB.direction) continue;
          const stopsB = tB.getEffectiveStops();

          for (let sa = 0; sa < stopsA.length - 1; sa++) {
            const a1 = stopsA[sa];
            const a2 = stopsA[sa + 1];
            if (a1.cancelled || a2.cancelled) continue;

            for (let sb = 0; sb < stopsB.length - 1; sb++) {
              const b1 = stopsB[sb];
              const b2 = stopsB[sb + 1];
              if (b1.cancelled || b2.cancelled) continue;

              if (a1.stationId === b1.stationId && a2.stationId === b2.stationId) {
                const depA = a1.dep > 0 ? a1.dep : a1.arr;
                const arrA = a2.arr > 0 ? a2.arr : a2.dep;
                const depB = b1.dep > 0 ? b1.dep : b1.arr;
                const arrB = b2.arr > 0 ? b2.arr : b2.dep;

                const isOvertake = (depA < depB && arrA > arrB) || (depA > depB && arrA < arrB);
                const isTooClose = Math.abs(arrA - arrB) < 20 || Math.abs(depA - depB) < 20;

                if (isOvertake || isTooClose) {
                  const st1 = TG.getStation(a1.stationId);
                  const st2 = TG.getStation(a2.stationId);
                  conflicts.push({
                    type: 'rear_end',
                    severity: 'warning',
                    title: `駅間追突・異常接近警告: ${st1.name}〜${st2.name}間`,
                    desc: `${tA.name} と ${tB.name} が同一区間で追い越し・異常接近！`,
                    trainAId: tA.id,
                    trainBId: tB.id,
                    trainAName: tA.name,
                    trainBName: tB.name,
                    stationAId: a1.stationId,
                    stationBId: a2.stationId,
                    time: (Math.max(depA, depB) + Math.min(arrA, arrB)) / 2,
                    dist: (st1.distance + st2.distance) / 2,
                    segmentA: { trainId: tA.id, stopIdx: sa },
                    segmentB: { trainId: tB.id, stopIdx: sb }
                  });
                }
              }
            }
          }
        }
      }

      // 3. 駅番線重複 (同一駅・同一番線に2列車滞留)
      TG.CONFIG.STATIONS.forEach(st => {
        st.platforms.forEach(plat => {
          const occs = [];
          activeTrains.forEach(t => {
            const effStops = t.getEffectiveStops();
            const activeStops = effStops.filter(s => !s.cancelled);
            effStops.forEach((s, idx) => {
              if (s.cancelled) return;
              if (s.stationId === st.id && t.getTargetTrack(st.id) === plat.id) {
                const isFirst = activeStops.length > 0 && activeStops[0].stationId === st.id;
                const isLast = activeStops.length > 0 && activeStops[activeStops.length - 1].stationId === st.id;
                const arr = s.arr > 0 ? s.arr : s.dep;
                const dep = s.dep > 0 ? s.dep : s.arr;
                const start = isFirst ? arr - 60 : arr - 15;
                const end = isLast ? dep + 60 : dep + 15;
                occs.push({ train: t, stopIdx: idx, start, end });
              }
            });
          });

          for (let i = 0; i < occs.length; i++) {
            for (let j = i + 1; j < occs.length; j++) {
              const o1 = occs[i];
              const o2 = occs[j];
              if (o1.train.id === o2.train.id) continue;

              if (Math.max(o1.start, o2.start) < Math.min(o1.end, o2.end)) {
                conflicts.push({
                  type: 'platform',
                  severity: 'warning',
                  title: `番線重複支障: ${st.name} ${plat.name}`,
                  desc: `${o1.train.name} と ${o2.train.name} が同一番線で重複滞留！`,
                  trainAId: o1.train.id,
                  trainBId: o2.train.id,
                  trainAName: o1.train.name,
                  trainBName: o2.train.name,
                  stationId: st.id,
                  platformId: plat.id,
                  trackId: plat.id,
                  nodeA: { trainId: o1.train.id, stationId: st.id },
                  nodeB: { trainId: o2.train.id, stationId: st.id },
                  time: (Math.max(o1.start, o2.start) + Math.min(o1.end, o2.end)) / 2,
                  dist: st.distance
                });
              }
            }
          }
        });
      });

      // 4. 折り返し車両不足チェック (元列車が運休/途中打切りで折り返し先が運転予定)
      activeTrains.forEach(trainB => {
        if (!trainB.previousTrainId) return;
        const trainA = this.getTrainById(trainB.previousTrainId);
        if (!trainA) return;
        const activeB = trainB.getActiveStops();
        if (activeB.length === 0) return;
        const originB = activeB[0];

        const activeA = trainA.getActiveStops();
        const reachesOrigin = activeA.length > 0 && activeA[activeA.length - 1].stationId === originB.stationId;
        if (!reachesOrigin) {
          const st = TG.getStation(originB.stationId);
          conflicts.push({
            type: 'turnaround_broken',
            severity: 'warning',
            title: `折り返し車両不足: ${trainB.name}`,
            desc: `${trainA.name} が運休/途中打切りのため ${trainB.name} (${st ? st.name : ''}発) に充当車両がありません`,
            trainAId: trainA.id,
            trainBId: trainB.id,
            trainAName: trainA.name,
            trainBName: trainB.name,
            stationId: originB.stationId,
            nodeA: { trainId: trainB.id, stationId: originB.stationId },
            time: originB.dep || originB.arr,
            dist: st ? st.distance : 0
          });
        }
      });

      this.conflicts = conflicts;
      return conflicts;
    }

    isSegmentConflict(trainId, fromStopIdx) {
      return this.conflicts.some(c =>
        (c.segmentA && c.segmentA.trainId === trainId && c.segmentA.stopIdx === fromStopIdx) ||
        (c.segmentB && c.segmentB.trainId === trainId && c.segmentB.stopIdx === fromStopIdx)
      );
    }

    isNodeConflict(trainId, stationId) {
      return this.conflicts.some(c =>
        (c.nodeA && c.nodeA.trainId === trainId && c.nodeA.stationId === stationId) ||
        (c.nodeB && c.nodeB.trainId === trainId && c.nodeB.stationId === stationId)
      );
    }

    // シミュレーション更新
    update(dtReal) {
      if (this.isGameOver || this.timeScale === 0) return;

      const simDt = dtReal * this.timeScale;
      this.currentTime += simDt;

      this.ensureUpcomingCycles();
      this.conflicts = this.detectConflicts();

      if (this.conflicts.length > 0 && this.lastConflictCount === 0) {
        const first = this.conflicts[0];
        this.addLog('danger', `🚨 ${first.title}: ${first.desc}`);
      } else if (this.conflicts.length === 0 && this.lastConflictCount > 0) {
        this.addLog('success', '✓ すべてのスジ衝突・支障が解消されました！');
      }
      this.lastConflictCount = this.conflicts.length;

      // 現在時刻での突発遅延イベント
      this.checkRandomEvents();

      let sumDelay = 0;
      for (const train of this.trains) {
        this.updateTrain(train, simDt);
        if (this.isGameOver) return;
        if (!train.isFinished() && !train.isFullyCancelled()) {
          sumDelay += train.getTotalDelayForScore();
        }
      }
      this.totalDelaySeconds = sumDelay;
    }

    triggerCollisionGameOver(detail) {
      if (this.isGameOver) return;
      this.incidentsCount++;
      this.isGameOver = true;
      this.gameOverReason = 'collision';
      this.collisionDetail = detail;
      this.timeScale = 0;
      this.addLog('danger', `💥 重大衝突事故発生: ${detail}`);
      if (TG.UI && TG.UI.onGameOver) {
        TG.UI.onGameOver(true, detail);
      }
    }

    updateTrain(train, dt) {
      if (train.isFinished()) return;

      if (train.isFullyCancelled()) {
        train.status = 'cancelled';
        return;
      }

      const isDown = train.direction === 'down';
      const currentStop = train.getCurrentStop();
      if (!currentStop) {
        train.status = 'arrived';
        return;
      }
      const nextStop = train.getNextStop();
      const currentStation = TG.getStation(currentStop.stationId);
      const nextStation = nextStop ? TG.getStation(nextStop.stationId) : null;

      // 1. 待機中 (scheduled)
      if (train.status === 'scheduled') {
        if (currentStop.cancelled) {
          const firstActive = train.stops.findIndex(s => !s.cancelled);
          if (firstActive < 0) {
            train.status = 'cancelled';
            return;
          }
          train.currentStopIdx = firstActive;
          train.currentStationId = train.stops[firstActive].stationId;
          const st = TG.getStation(train.currentStationId);
          if (st) train.distance = st.distance;
        }

        const activeStop = train.getCurrentStop();
        const depTime = activeStop.dep > 0 ? activeStop.dep : activeStop.arr;
        if (this.currentTime >= depTime) {
          if (train.holdDeparture) {
            train.status = 'stopped';
            return;
          }

          // 折り返し元列車の到着＋最低折り返し時間チェック
          if (train.previousTrainId) {
            const prevTrain = this.getTrainById(train.previousTrainId);
            if (prevTrain && !prevTrain.isFullyCancelled()) {
              const prevActive = prevTrain.getActiveStops(true);
              const prevLast = prevActive[prevActive.length - 1];
              if (prevLast && prevLast.stationId === activeStop.stationId) {
                const prevFinished = prevTrain.status === 'arrived';
                const prevArrTime = prevLast.arr || this.currentTime;
                if (!prevFinished || this.currentTime < prevArrTime + train.minTurnaroundTime) {
                  train.status = 'waiting_signal';
                  train.signalAspect = 'R';
                  train.waitingReason = `折り返し ${prevTrain.name} 待ち`;
                  train.delaySeconds += dt;
                  return;
                }
              }
            }
          }

          // 単線区間での出発可否チェック
          const stCur = TG.getStation(activeStop.stationId);
          const nStop = train.getNextStop();
          const stNext = nStop ? TG.getStation(nStop.stationId) : null;
          if (stNext && (TG.isSingleTrackDistance(stCur.distance) || TG.isSingleTrackDistance(stNext.distance))) {
            const oppTrain = this.getTrainInSingleTrackSection(stCur.distance, stNext.distance, train.id);
            if (oppTrain) {
              train.status = 'waiting_signal';
              train.signalAspect = 'R';
              train.waitingReason = `単線対向 ${oppTrain.name} 待ち`;
              train.delaySeconds += dt;
              return;
            }
          }

          // 発車
          train.status = 'running';
          train.isAtStation = false;
          train.dwellTimer = 0;
          train.signalAspect = 'G';
          train.waitingReason = '';
          this.addLog('info', `${train.name} (${train.typeConfig.name}) ${stCur.name} を発車`);
        }
        return;
      }

      // 2. 駅停車中 (stopped)
      if (train.status === 'stopped') {
        if (train.activeIncident) {
          train.activeIncident.remaining -= dt;
          train.delaySeconds += dt;
          if (train.activeIncident.remaining <= 0) {
            this.addLog('success', `${train.name} [${train.activeIncident.title}] 対応完了・運転再開準備よし`);
            train.activeIncident = null;
          }
          return;
        }

        train.dwellTimer += dt;
        const plannedDep = currentStop.dep;
        const minDepTime = plannedDep ? plannedDep : this.currentTime;
        const requiredDwell = Math.max(30, currentStop.minDwellOverride || Math.min(train.typeConfig.stopDuration, 30));

        if (train.holdDeparture) {
          train.delaySeconds += dt;
          return;
        }

        if (train.dwellTimer >= requiredDwell && this.currentTime >= minDepTime) {
          if (!nextStop) {
            train.status = 'arrived';
            const origLast = train.origStops[train.currentStopIdx];
            const planArr = origLast ? (origLast.origArr || origLast.arr) : 0;
            train.finalArrivalDelay = planArr > 0 ? Math.max(0, this.currentTime - planArr) : 0;
            this.addLog('success', `🏁 ${train.name} 終着 ${currentStation.name} 到着 (${train.getDelayDisplay()})`);
            return;
          }

          // 接続列車待ちチェック
          if (train.incomingConnections && train.incomingConnections.length > 0 && !(train.brokenConnections && train.brokenConnections[currentStop.stationId])) {
            for (const inc of train.incomingConnections) {
              if (inc.stationId !== currentStop.stationId) continue;
              const feeder = this.getTrainById(inc.fromTrainId);
              if (!feeder || feeder.isFullyCancelled()) continue;
              const fStop = feeder.stops.find(s => s.stationId === currentStop.stationId && !s.cancelled && !s.pass);
              if (!fStop) continue;
              const fIdx = feeder.stops.indexOf(fStop);
              const hasFeederArrived = feeder.currentStopIdx > fIdx || (feeder.currentStopIdx === fIdx && feeder.isAtStation) || feeder.status === 'arrived';
              if (!hasFeederArrived || this.currentTime < (fStop.arr || this.currentTime) + (inc.minConnectTime || 30)) {
                train.status = 'waiting_signal';
                train.signalAspect = 'R';
                train.waitingReason = `接続 ${feeder.name} 待ち`;
                train.delaySeconds += dt;
                return;
              }
            }
          }

          // 単線区間の駅間排他チェック
          if (TG.isSingleTrackDistance(currentStation.distance) || TG.isSingleTrackDistance(nextStation.distance)) {
            const oppTrain = this.getTrainInSingleTrackSection(currentStation.distance, nextStation.distance, train.id);
            if (oppTrain) {
              train.status = 'waiting_signal';
              train.signalAspect = 'R';
              train.waitingReason = `単線対向 ${oppTrain.name} 交換待ち`;
              train.delaySeconds += dt;
              return;
            }
          }

          // 複線先行列車チェック
          const ahead = this.getAheadTrain(train);
          if (ahead && Math.abs(ahead.distance - train.distance) < 1.5) {
            train.status = 'waiting_signal';
            train.signalAspect = 'R';
            train.waitingReason = `先行 ${ahead.name} 追従待機`;
            train.delaySeconds += dt;
            return;
          }

          // 発車！
          train.status = 'running';
          train.isAtStation = false;
          train.dwellTimer = 0;
          train.signalAspect = 'G';
          train.waitingReason = '';
          this.addLog('info', `${train.name} ${currentStation.name} 発車 (次: ${nextStation.name})`);
        }
        return;
      }

      // 3. 信号待ち (waiting_signal)
      if (train.status === 'waiting_signal') {
        train.delaySeconds += dt;

        // 折り返し待ち中だった場合
        if (train.isAtStation && train.previousTrainId && train.waitingReason.startsWith('折り返し')) {
          const prevTrain = this.getTrainById(train.previousTrainId);
          if (prevTrain && !prevTrain.isFullyCancelled()) {
            const prevActive = prevTrain.getActiveStops(true);
            const prevLast = prevActive[prevActive.length - 1];
            if (prevLast && prevLast.stationId === currentStop.stationId) {
              if (prevTrain.status !== 'arrived' || this.currentTime < (prevLast.arr || this.currentTime) + train.minTurnaroundTime) {
                return;
              }
            }
          }
        }

        // 接続待ち中だった場合
        if (train.isAtStation && train.waitingReason.startsWith('接続')) {
          if (!(train.brokenConnections && train.brokenConnections[currentStop.stationId])) {
            const waitingFor = train.incomingConnections.some(inc => {
              if (inc.stationId !== currentStop.stationId) return false;
              const feeder = this.getTrainById(inc.fromTrainId);
              if (!feeder || feeder.isFullyCancelled()) return false;
              const fStop = feeder.stops.find(s => s.stationId === currentStop.stationId && !s.cancelled && !s.pass);
              if (!fStop) return false;
              const fIdx = feeder.stops.indexOf(fStop);
              const arrived = feeder.currentStopIdx > fIdx || (feeder.currentStopIdx === fIdx && feeder.isAtStation) || feeder.status === 'arrived';
              return !arrived || this.currentTime < (fStop.arr || this.currentTime) + (inc.minConnectTime || 30);
            });
            if (waitingFor) return;
          }
        }

        // 単線区間が空いたか再チェック
        if (train.isAtStation && nextStation && (TG.isSingleTrackDistance(currentStation.distance) || TG.isSingleTrackDistance(nextStation.distance))) {
          const oppTrain = this.getTrainInSingleTrackSection(currentStation.distance, nextStation.distance, train.id);
          if (!oppTrain) {
            train.status = 'running';
            train.isAtStation = false; // 修正: 駅出発時に isAtStation = false を必ず設定
            train.dwellTimer = 0;
            train.signalAspect = 'G';
            train.waitingReason = '';
            this.addLog('info', `${train.name} 出発信号青: 単線区間へ進入開始`);
            return;
          }
        } else if (train.waitingStationId) {
          const targetTrack = train.getTargetTrack(train.waitingStationId);
          const occupier = this.getOccupiedPlatform(targetTrack, train.id);
          if (!occupier) {
            train.status = 'running';
            train.isAtStation = false;
            train.waitingStationId = null;
            train.signalAspect = 'G';
            train.waitingReason = '';
            return;
          }
        } else {
          const ahead = this.getAheadTrain(train);
          if (!ahead || Math.abs(ahead.distance - train.distance) >= 1.5) {
            train.status = 'running';
            train.isAtStation = false;
            train.dwellTimer = 0;
            train.signalAspect = 'G';
            train.waitingReason = '';
            return;
          }
        }
        return;
      }

      // 4. 駅間走行中 (running)
      if (train.status === 'running') {
        // 駅間突発トラブル発生中 (現在時刻で停車/対応)
        if (train.activeIncident) {
          train.speed = 0;
          train.activeIncident.remaining -= dt;
          train.delaySeconds += dt;
          if (train.activeIncident.remaining <= 0) {
            this.addLog('success', `${train.name} [${train.activeIncident.title}] 対応完了・運転再開`);
            train.activeIncident = null;
          }
          return;
        }

        let speedLimit = train.typeConfig.speed;

        // 単線区間の正面衝突判定
        if (TG.isSingleTrackDistance(train.distance)) {
          const oppTrain = this.getOppositeTrainInSameSection(train);
          if (oppTrain) {
            this.triggerCollisionGameOver(`単線正面衝突: ${train.name} × ${oppTrain.name} (${train.distance.toFixed(1)}km地点)`);
            return;
          }
        }

        // 同方向の先行列車との間隔・追突チェック
        const ahead = this.getAheadTrain(train);
        if (ahead) {
          const distToAhead = Math.abs(ahead.distance - train.distance);
          if (distToAhead < 0.12 && !ahead.isAtStation && train.speed > 5) {
            this.triggerCollisionGameOver(`追突事故: ${train.name} × ${ahead.name} (${train.distance.toFixed(1)}km地点)`);
            return;
          } else if (distToAhead < 0.5) {
            train.speed = 0;
            train.status = 'waiting_signal';
            train.signalAspect = 'R';
            train.waitingReason = `先行 ${ahead.name} 閉塞停止`;
            train.delaySeconds += dt;
            return;
          } else if (distToAhead < 1.5) {
            speedLimit = Math.min(speedLimit, 35);
            train.signalAspect = 'Y';
          } else if (distToAhead < 3.0) {
            speedLimit = Math.min(speedLimit, 55);
            train.signalAspect = 'Y';
          } else {
            train.signalAspect = 'G';
          }
        }

        // 次駅接近判定 (バグ修正: 常に nextStop をターゲットにする)
        const targetStop = nextStop || currentStop;
        const targetStation = TG.getStation(targetStop.stationId);
        const distToStation = Math.abs(targetStation.distance - train.distance);

        // 駅手前 1.0km (停車駅・または単線進入時は番線空きチェック)
        if (distToStation < 1.0 && !targetStop.pass) {
          const targetTrack = train.getTargetTrack(targetStop.stationId);
          const occupier = this.getOccupiedPlatform(targetTrack, train.id);

          if (occupier) {
            train.speed = 0;
            train.status = 'waiting_signal';
            train.waitingStationId = targetStop.stationId;
            train.signalAspect = 'R';
            train.waitingReason = `${targetStation.name} ${targetTrack} 支障中`;
            train.delaySeconds += dt;
            this.addLog('warn', `⚠️ 場内停止: ${train.name} - ${targetStation.name} ${targetTrack} が ${occupier.name} で支障中`);
            return;
          }

          speedLimit = Math.min(speedLimit, 45);
        }

        // 駅到着・通過判定
        if (distToStation <= 0.12) {
          train.distance = targetStation.distance;

          if (targetStop.pass) {
            train.currentStopIdx = train.stops.indexOf(targetStop);
            train.isAtStation = false;
            this.addLog('info', `${train.name} ${targetStation.name} 通過`);
          } else {
            train.speed = 0;
            train.isAtStation = true;
            train.status = 'stopped';
            train.currentStopIdx = train.stops.indexOf(targetStop);
            train.currentStationId = targetStop.stationId;
            train.dwellTimer = 0;

            if (targetStop.arr > 0) {
              const delay = Math.max(0, this.currentTime - targetStop.arr);
              train.delaySeconds = Math.max(train.delaySeconds, delay);
            }

            // 終着判定 (次駅なし)
            const hasMore = train.getNextStop() !== null;
            if (!hasMore) {
              train.status = 'arrived';
              const origStop = train.origStops[train.currentStopIdx];
              const planArr = origStop ? (origStop.origArr || origStop.arr) : 0;
              train.finalArrivalDelay = planArr > 0 ? Math.max(0, this.currentTime - planArr) : 0;
              this.addLog('success', `🏁 ${train.name} 終着 ${targetStation.name} 到着完了！`);
            } else {
              this.addLog('info', `${train.name} ${targetStation.name} 到着 (${train.getDelayDisplay()})`);
            }
          }
          return;
        }

        // 速度更新 & 距離移動
        const accel = 4.0 * dt;
        if (train.speed < speedLimit) {
          train.speed = Math.min(speedLimit, train.speed + accel);
        } else {
          train.speed = Math.max(speedLimit, train.speed - accel * 1.5);
        }

        const moveDist = (train.speed / 3600) * dt;
        if (isDown) {
          train.distance += moveDist;
        } else {
          train.distance -= moveDist;
        }
      }
    }

    getAheadTrain(train) {
      const isDown = train.direction === 'down';
      let closest = null;
      let minDiff = Infinity;

      for (const t of this.trains) {
        if (t.id === train.id || t.direction !== train.direction || t.isFinished()) continue;

        if (isDown && t.distance > train.distance) {
          const diff = t.distance - train.distance;
          if (diff < minDiff) {
            minDiff = diff;
            closest = t;
          }
        } else if (!isDown && t.distance < train.distance) {
          const diff = train.distance - t.distance;
          if (diff < minDiff) {
            minDiff = diff;
            closest = t;
          }
        }
      }
      return closest;
    }

    // 同一単線ブロック内にいる対向列車の検出 (駅を挟まない同一駅間のみ衝突扱い)
    getOppositeTrainInSameSection(train) {
      const isDown = train.direction === 'down';
      const singleStations = TG.CONFIG.STATIONS.slice(20); // 熱海〜下田

      // 現在の単線駅間を特定
      let secMin = 104.6;
      let secMax = 170.2;
      for (let i = 0; i < singleStations.length - 1; i++) {
        const d1 = singleStations[i].distance;
        const d2 = singleStations[i + 1].distance;
        if (train.distance >= d1 - 0.05 && train.distance <= d2 + 0.05) {
          secMin = d1;
          secMax = d2;
          break;
        }
      }

      for (const t of this.trains) {
        if (t.id === train.id || t.direction === train.direction || t.isFinished() || t.isAtStation) continue;
        if (t.distance > secMin + 0.05 && t.distance < secMax - 0.05) {
          if ((isDown && t.distance > train.distance) || (!isDown && t.distance < train.distance)) {
            if (Math.abs(t.distance - train.distance) < 2.5) {
              return t;
            }
          }
        }
      }
      return null;
    }

   // ================================================================
    // 突発遅延イベント
    // ・ゲーム開始30秒間は発生しない
    // ・30秒経過後、150～270秒のランダムな間隔で発生
    // ・発生時点の現在時刻からのみ遅延を反映
    // ・過去のダイヤは変更しない
    // ================================================================
    checkRandomEvents() {

        // ゲーム開始から30秒間は遅延を発生させない
        if (this.currentTime < this.delayEventStartTime) {
            return;
        }

        // 次回イベント発生時刻に達していなければ何もしない
        if (this.currentTime < this.nextEventTime) {
            return;
        }

        // 次回イベントを150～270秒後に設定
        this.nextEventTime =
            this.currentTime + 150 + Math.random() * 120;

        // 現在運行中で、遅延イベントが発生していない列車を抽出
        const candidates = this.trains.filter(t =>
            !t.isFinished() &&
            !t.isFullyCancelled() &&
            t.status !== 'scheduled' &&
            !t.activeIncident
        );

        // 対象列車がいなければ今回は発生させない
        if (candidates.length === 0) {
            return;
        }

        // 対象列車をランダムに選択
        const train = candidates[
            Math.floor(Math.random() * candidates.length)
        ];

        // 遅延内容をランダムに選択
        const eventTpl = TG.CONFIG.DELAY_EVENTS[
            Math.floor(Math.random() * TG.CONFIG.DELAY_EVENTS.length)
        ];

        // 遅延時間をランダムに決定
        const delayDuration = Math.floor(
            eventTpl.minDelay +
            Math.random() * (eventTpl.maxDelay - eventTpl.minDelay)
        );

        // 選択した列車に遅延イベントを設定
        train.activeIncident = {
            title: eventTpl.title,
            remaining: delayDuration,
            total: delayDuration
        };

        // 現在時刻を基準に遅延を反映
        // 過去の時刻は変更せず、現在時刻以降にのみ伝播させる
        train.applyRealtimeDelayAtCurrentTime(
            delayDuration,
            this.currentTime,
            eventTpl.title
        );

        // 遅延統計を更新
        this.delayEventCount++;
        this.externalDelaySeconds += delayDuration;

        // 折り返し列車・接続列車へ遅延を伝播
        this.propagateLinkedSchedules(true);

        // 運行ログに記録
        this.addLog(
            'warn',
            `🚨 突発遅延発生 [${TG.formatTimeShort(this.currentTime)}]: ` +
            `${train.name} (${eventTpl.title} / +${Math.round(delayDuration / 60)}分)`
        );
    }

    // ================================================================
    // スコア算出
    // ・事故を起こさずに運行できた時間: +10点 / 1分
    // ・突発遅延発生ボーナス: +50点 / 件 ＋ +10点 / 発生遅延1分
    // ・電車遅延ペナルティ: -5点 / 遅延合計1分
    // ・運休ペナルティ: -5点 / 運休駅数
    // ================================================================
    calculateScore() {
      const elapsedSec = Math.max(0, this.currentTime - TG.CONFIG.START_TIME);
      const survivalMinutes = Math.floor(elapsedSec / 60);
      const survivalPoints = survivalMinutes * 10;

      const delayBonus = this.delayEventCount * 50 + Math.floor(this.externalDelaySeconds / 60) * 10;

      let totalDelaySec = 0;
      let cancelledStops = 0;
      this.trains.forEach(t => {
        if (t.isFullyCancelled() || t.status === 'cancelled') {
          cancelledStops += t.origStops.length;
        } else {
          totalDelaySec += t.getTotalDelayForScore();
          cancelledStops += t.getCancelledStopCount();
        }
      });

      const delayMinutes = totalDelaySec / 60;
      const delayPenalty = Math.floor(delayMinutes * 5);
      const cancelPenalty = cancelledStops * 5;

      const score = Math.max(0, survivalPoints + delayBonus - delayPenalty - cancelPenalty);

      let rank = 'D';
      if (score >= 800) rank = 'S';
      else if (score >= 500) rank = 'A';
      else if (score >= 300) rank = 'B';
      else if (score >= 150) rank = 'C';

      return {
        score,
        rank,
        survivalMinutes,
        survivalPoints,
        delayEventCount: this.delayEventCount,
        delayBonus,
        delayMinutes: Math.round(delayMinutes * 10) / 10,
        delayPenalty,
        cancelledStops,
        cancelPenalty
      };
    }
  }

  TG.Simulation = Simulation;

})(window.TrainGame);

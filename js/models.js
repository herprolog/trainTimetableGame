/**
 * models.js - 列車・駅・スジ仮調整・待避設定・運休・折り返しモデル
 */
window.TrainGame = window.TrainGame || {};

(function(TG) {
  'use strict';

  const MIN_DWELL = 30; // 駅での最小停車時間 (秒)

  class Train {
    constructor(def) {
      this.id = def.id;
      this.patternKey = def.patternKey || null;
      this.name = def.name || def.id;
      this.type = def.type; // 'local', 'rapid', 'express'
      this.typeConfig = TG.CONFIG.TRAIN_TYPES[this.type];
      this.direction = def.direction; // 'down' | 'up'
      this.cycleIndex = def.cycleIndex || 0;

      // 元々の基本計画時刻 (遅延判定・回復基準)
      this.origStops = def.stops.map(s => ({
        ...s,
        origArr: s.origArr !== undefined ? s.origArr : s.arr,
        origDep: s.origDep !== undefined ? s.origDep : s.dep,
        origPass: s.origPass !== undefined ? !!s.origPass : !!s.pass,
        cancelled: false
      }));

      // 現在確定済みの運行時刻
      this.stops = this.origStops.map(s => ({
        ...s,
        isCommittedModified: false,
        isDelayed: false,
        minDwellOverride: 0
      }));

      // 仮調整中の未確定スケジュール (null なら仮調整なし)
      this.draftStops = null;

      // 状態管理
      this.status = 'scheduled'; // 'scheduled', 'running', 'waiting_signal', 'stopped', 'arrived', 'cancelled', 'incident'
      this.currentStopIdx = 0;
      this.isAtStation = true;
      this.currentStationId = this.stops[0].stationId;

      const initStation = TG.getStation(this.currentStationId);
      this.distance = initStation ? initStation.distance : 0.0;
      this.speed = 0;

      // プレイヤー指令
      this.holdDeparture = false;
      this.assignedTracks = {};
      this.stops.forEach(s => {
        this.assignedTracks[s.stationId] = s.trackId;
      });
      this.draftTracks = null;

      // 遅延・イベント管理
      this.delaySeconds = 0;
      this.finalArrivalDelay = 0;
      this.incidentPoints = []; // [{ time, distance, duration, segmentIdx, title }]

      this.dwellTimer = 0;
      this.activeIncident = null;
      this.signalAspect = 'G';
      this.waitingReason = '';
      this.waitingStationId = null;

      // 折り返し・接続管理
      this.turnaroundTrainId = def.turnaroundTrainId || null;
      this.previousTrainId = def.previousTrainId || null;
      this.minTurnaroundTime = def.minTurnaroundTime !== undefined
        ? def.minTurnaroundTime
        : (this.type === 'local' ? 120 : 300);
      this.connections = def.connections || []; // [{ targetTrainId, stationId, minConnectTime }]
      this.incomingConnections = []; // Simulation側で設定
      this.brokenConnections = {};   // { [stationId]: true } 接続待ち解除フラグ
    }

    hasPendingDraft() {
      return this.draftStops !== null;
    }

    getEffectiveStops() {
      return this.draftStops || this.stops;
    }

    ensureDraft() {
      if (!this.draftStops) {
        this.draftStops = this.stops.map(s => ({
          ...s,
          isDraftModified: false
        }));
        this.draftTracks = { ...this.assignedTracks };
      }
      return this.draftStops;
    }

    // 取消 (この列車の未確定変更を破棄)
    rollbackPendingShift() {
      this.draftStops = null;
      this.draftTracks = null;
    }

    // 確定 (未確定変更を確定スケジュールへ反映)
    commitPendingShift() {
      if (!this.draftStops) return false;

      this.stops = this.draftStops.map(s => {
        const wasDraft = !!s.isDraftModified;
        const copy = { ...s };
        delete copy.isDraftModified;
        if (wasDraft) {
          copy.isCommittedModified = true;
        }
        return copy;
      });

      if (this.draftTracks) {
        this.assignedTracks = { ...this.draftTracks };
      }

      this.draftStops = null;
      this.draftTracks = null;

      // 全区間運休なら状態を cancelled に
      if (this.isFullyCancelled() && this.status === 'scheduled') {
        this.status = 'cancelled';
      } else if (!this.isFullyCancelled() && this.status === 'cancelled') {
        this.status = 'scheduled';
      }

      // 始発駅が変更された場合、現在未出発なら出発駅を更新
      if (this.status === 'scheduled') {
        const firstActiveIdx = this.stops.findIndex(s => !s.cancelled);
        if (firstActiveIdx >= 0) {
          this.currentStopIdx = firstActiveIdx;
          this.currentStationId = this.stops[firstActiveIdx].stationId;
          const st = TG.getStation(this.currentStationId);
          if (st) this.distance = st.distance;
        }
      }

      this.recalcDelaySeconds();
      return true;
    }

    recalcDelaySeconds() {
      if (this.isFullyCancelled()) {
        this.delaySeconds = 0;
        return;
      }
      const curStop = this.stops[this.currentStopIdx];
      if (!curStop) return;
      const origStop = this.origStops[this.currentStopIdx];
      if (!origStop) return;
      const planTime = origStop.dep > 0 ? origStop.dep : origStop.arr;
      const curTime = curStop.dep > 0 ? curStop.dep : curStop.arr;
      if (planTime > 0 && curTime > 0) {
        this.delaySeconds = Math.max(0, curTime - planTime);
      }
    }

    // ================================================================
    // ダイヤ変更伝播エンジン
    // fromStopIndex の出発時刻を targetDepTime に設定し、以降へ伝播
    // allowEarlyStart=true の場合、現在駅の元の発車時刻を下回ることを許可
    // ================================================================
    propagateSchedule(
      stopsArr,
      fromStopIndex,
      targetDepTime,
      flagName = null,
      minTargetDep = null,
      allowEarlyStart = false
    ) {
      if (fromStopIndex < 0 || fromStopIndex >= stopsArr.length) {
        return stopsArr;
      }

      const startStop = stopsArr[fromStopIndex];
      if (startStop.cancelled) return stopsArr;

      const origStart = this.origStops[fromStopIndex];

      const floorDep = allowEarlyStart
        ? 0
        : (
            minTargetDep !== null
              ? minTargetDep
              : (origStart.dep > 0 ? origStart.dep : origStart.arr)
          );

      const clampedDep = Math.max(floorDep, targetDepTime);
      const isLastActive =
        this.findNextActiveIndex(stopsArr, fromStopIndex) < 0;

      if (isLastActive) {
        startStop.arr = clampedDep;
        startStop.dep = 0;
      } else {
        startStop.dep = clampedDep;

        if (startStop.pass) {
          startStop.arr = clampedDep;
        }
      }

      if (flagName) {
        startStop[flagName] = true;
      }

      let prevIdx = fromStopIndex;

      for (
        let idx = fromStopIndex + 1;
        idx < stopsArr.length;
        idx++
      ) {
        const currStop = stopsArr[idx];

        if (currStop.cancelled) continue;

        const prevStop = stopsArr[prevIdx];
        const origPrev = this.origStops[prevIdx];
        const origCurr = this.origStops[idx];

        const basePrevDep =
          origPrev.dep > 0 ? origPrev.dep : origPrev.arr;

        const baseCurrArr =
          origCurr.arr > 0 ? origCurr.arr : origCurr.dep;

        const standardTravelTime = Math.max(
          30,
          baseCurrArr - basePrevDep
        );

        const prevDepTime =
          prevStop.dep > 0 ? prevStop.dep : prevStop.arr;

        const newArrTime = prevDepTime + standardTravelTime;

        currStop.arr = newArrTime;

        const nextActive =
          this.findNextActiveIndex(stopsArr, idx);

        if (nextActive < 0) {
          currStop.dep = 0;
        } else if (currStop.pass) {
          currStop.dep = newArrTime;
        } else {
          const planDep =
            origCurr.dep > 0 ? origCurr.dep : origCurr.arr;

          const dwellReq = Math.max(
            MIN_DWELL,
            currStop.minDwellOverride || 0
          );

          // 遅延回復後も、各駅の最低停車時間は維持する。
          // 元の発車時刻より早く到着した場合は元の時刻まで待つ。
          currStop.dep = Math.max(
            planDep,
            newArrTime + dwellReq
          );
        }

        if (flagName) {
          currStop[flagName] = true;
        }

        prevIdx = idx;
      }

      return stopsArr;
    }

    findNextActiveIndex(stopsArr, fromIdx) {
      for (let i = fromIdx + 1; i < stopsArr.length; i++) {
        if (!stopsArr[i].cancelled) return i;
      }
      return -1;
    }

    // ドラッグによる仮調整 (fromStopIndex の出発時刻を newDepSec に設定)
    setDraftDepartureAt(fromStopIndex, newDepSec) {
      const draft = this.ensureDraft();
      const committedStop = this.stops[fromStopIndex];
      if (!committedStop || committedStop.cancelled) return;

      const committedDep = committedStop.dep > 0 ? committedStop.dep : committedStop.arr;
      const clampedDep = Math.max(committedDep, newDepSec);

      this.propagateSchedule(draft, fromStopIndex, clampedDep, 'isDraftModified', committedDep);

      // 確定値と完全一致に戻った駅は isDraftModified をクリア
      for (let i = 0; i < draft.length; i++) {
        const d = draft[i];
        const c = this.stops[i];
        const sameTime = Math.abs((d.arr || 0) - (c.arr || 0)) < 1 && Math.abs((d.dep || 0) - (c.dep || 0)) < 1;
        const sameFlags = d.pass === c.pass && d.cancelled === c.cancelled && d.trackId === c.trackId;
        if (sameTime && sameFlags) {
          d.isDraftModified = false;
        }
      }

      // 全部確定値と同じならドラフト解除
      const anyModified = draft.some(d => d.isDraftModified);
      if (!anyModified) {
        this.rollbackPendingShift();
      }
    }

    // 互換メソッド (旧API呼び出し用)
    setPendingShift(fromStopIndex, seconds) {
      const committedStop = this.stops[fromStopIndex];
      if (!committedStop) return;
      const committedDep = committedStop.dep > 0 ? committedStop.dep : committedStop.arr;
      this.setDraftDepartureAt(fromStopIndex, committedDep + Math.max(0, seconds));
    }

    // 待避・臨時停車設定 (通過駅 -> 停車駅 のみ許可。停車駅 -> 通過駅 は不可)
    setRefugeStop(stationId, shouldStop, dwellSec = 120, trackId = null, asDraft = true) {
      const stopsArr = asDraft ? this.ensureDraft() : this.stops;
      const idx = stopsArr.findIndex(s => s.stationId === stationId);
      if (idx < 0) return { ok: false, reason: '対象駅が見つかりません' };

      const stop = stopsArr[idx];
      if (!stop.origPass && !shouldStop) {
        return { ok: false, reason: '元々の停車駅を通過に変更することはできません' };
      }

      const flagName = asDraft ? 'isDraftModified' : 'isCommittedModified';

      if (shouldStop) {
        stop.pass = false;
        const dwell = Math.max(MIN_DWELL, dwellSec || 120);
        stop.minDwellOverride = dwell;
        if (trackId) {
          stop.trackId = trackId;
          if (asDraft && this.draftTracks) this.draftTracks[stationId] = trackId;
          else this.assignedTracks[stationId] = trackId;
        }
        const arrTime = stop.arr > 0 ? stop.arr : stop.dep;
        this.propagateSchedule(stopsArr, idx, arrTime + dwell, flagName);
      } else {
        // 元の通過駅を再び通過に戻す
        stop.pass = true;
        stop.minDwellOverride = 0;
        if (trackId) {
          stop.trackId = trackId;
          if (asDraft && this.draftTracks) this.draftTracks[stationId] = trackId;
          else this.assignedTracks[stationId] = trackId;
        }
        const origArr = this.origStops[idx].arr;
        const minArr = idx > 0 ? (stopsArr[idx - 1].dep + Math.max(30, this.origStops[idx].arr - (this.origStops[idx - 1].dep || this.origStops[idx - 1].arr))) : origArr;
        stop.arr = Math.max(origArr, minArr);
        this.propagateSchedule(stopsArr, idx, stop.arr, flagName, origArr);
      }

      if (!asDraft) this.recalcDelaySeconds();
      return { ok: true };
    }

    // 運休・区間運休設定
    // mode: 'none' | 'full' | 'terminate_at' | 'start_from'
    setCancellation(mode, stationId = null, asDraft = true) {
      const stopsArr = asDraft ? this.ensureDraft() : this.stops;
      const flagName = asDraft ? 'isDraftModified' : 'isCommittedModified';

      if (mode === 'full') {
        if (this.status !== 'scheduled' && this.status !== 'cancelled') {
          return { ok: false, reason: 'すでに運転を開始している列車は全区間運休にできません（途中駅打ち切りをご利用ください）' };
        }
        stopsArr.forEach(s => {
          s.cancelled = true;
          s[flagName] = true;
        });
        if (!asDraft) {
          this.status = 'cancelled';
          this.recalcDelaySeconds();
        }
        return { ok: true };
      }

      if (mode === 'terminate_at') {
        const idx = stopsArr.findIndex(s => s.stationId === stationId);
        if (idx <= 0) return { ok: false, reason: '途中駅打ち切りは2駅目以降を指定してください' };
        if (idx < this.currentStopIdx) {
          return { ok: false, reason: 'すでに通過・発車済みの駅では打ち切りできません' };
        }
        for (let i = 0; i < stopsArr.length; i++) {
          if (i <= idx) {
            stopsArr[i].cancelled = false;
            if (i === idx) {
              stopsArr[i].dep = 0;
              stopsArr[i].pass = false;
              stopsArr[i][flagName] = true;
            }
          } else {
            stopsArr[i].cancelled = true;
            stopsArr[i][flagName] = true;
          }
        }
        if (!asDraft) this.recalcDelaySeconds();
        return { ok: true };
      }

      if (mode === 'start_from') {
        if (this.status !== 'scheduled' && this.status !== 'cancelled') {
          return { ok: false, reason: 'すでに運転を開始している列車は始発駅を変更できません' };
        }
        const idx = stopsArr.findIndex(s => s.stationId === stationId);
        if (idx < 0 || idx >= stopsArr.length - 1) {
          return { ok: false, reason: '終着駅より前の駅を指定してください' };
        }
        for (let i = 0; i < stopsArr.length; i++) {
          if (i < idx) {
            stopsArr[i].cancelled = true;
            stopsArr[i][flagName] = true;
          } else {
            stopsArr[i].cancelled = false;
            if (i === idx) {
              stopsArr[i].arr = 0;
              stopsArr[i].pass = false;
              if (!stopsArr[i].dep) {
                stopsArr[i].dep = this.origStops[i].dep || this.origStops[i].arr;
              }
              stopsArr[i][flagName] = true;
            }
          }
        }
        if (!asDraft) {
          if (this.status === 'cancelled') this.status = 'scheduled';
          this.currentStopIdx = idx;
          this.currentStationId = stopsArr[idx].stationId;
          const st = TG.getStation(this.currentStationId);
          if (st) this.distance = st.distance;
          this.recalcDelaySeconds();
        }
        return { ok: true };
      }

      if (mode === 'none') {
        for (let i = 0; i < stopsArr.length; i++) {
          stopsArr[i].cancelled = false;
          stopsArr[i].pass = this.origStops[i].origPass;
          stopsArr[i].arr = Math.max(stopsArr[i].arr || 0, this.origStops[i].origArr || 0);
          stopsArr[i].dep = i < stopsArr.length - 1
            ? Math.max(stopsArr[i].dep || 0, this.origStops[i].origDep || 0)
            : 0;
          stopsArr[i][flagName] = true;
        }
        if (!asDraft) {
          if (this.status === 'cancelled') {
            this.status = 'scheduled';
            this.currentStopIdx = 0;
            this.currentStationId = stopsArr[0].stationId;
            const st = TG.getStation(this.currentStationId);
            if (st) this.distance = st.distance;
          }
          this.recalcDelaySeconds();
        }
        return { ok: true };
      }

      return { ok: false, reason: '不正な運休モードです' };
    }

    // 駅ごとの時刻・番線手動編集
    updateStopSchedule(stationId, newArr, newDep, newTrackId, asDraft = true) {
      const stopsArr = asDraft ? this.ensureDraft() : this.stops;

      const stopIdx = stopsArr.findIndex(s => s.stationId === stationId);

      if (stopIdx < 0) {
        return { ok: false, reason: '対象駅が見つかりません' };
      }

      const stop = stopsArr[stopIdx];

      if (stop.cancelled) {
        return { ok: false, reason: '運休扱いの駅は編集できません' };
      }

      const origStop = this.origStops[stopIdx];
      const flagName = asDraft ? 'isDraftModified' : 'isCommittedModified';

      const isLastActive = this.findNextActiveIndex(stopsArr, stopIdx) < 0;

      // 終着駅には出発時刻を設定できない
      if (isLastActive && newDep !== undefined && newDep !== null) {
        return {
          ok: false,
          reason: '終着駅には出発時刻を設定できません'
        };
      }

      // 番線変更
      if (newTrackId) {
        this.assignTrack(stationId, newTrackId, asDraft);
        stop[flagName] = true;
      }

      // 到着時刻変更
      if (newArr !== undefined && newArr !== null) {
        const minArr = origStop.arr > 0
          ? origStop.arr
          : (origStop.dep > 0 ? origStop.dep : 0);

        stop.arr = Math.max(minArr, newArr);
        stop[flagName] = true;
      }

      if (isLastActive) {
        // 終着駅は到着時刻だけ管理
        stop.dep = 0;
        stop[flagName] = true;
      } else {
        // 出発時刻の下限
        const minDep = origStop.dep > 0
          ? origStop.dep
          : origStop.arr;

        const requestedDep =
          newDep !== undefined && newDep !== null
            ? newDep
            : (stop.dep > 0 ? stop.dep : stop.arr);

        // 通過駅は停車時間不要。それ以外は最低30秒
        const minDwell = stop.pass ? 0 : MIN_DWELL;

        // 到着時刻と出発時刻の前後関係を保証
        const targetDep = Math.max(
          minDep,
          requestedDep || 0,
          (stop.arr || 0) + minDwell
        );

        // 後続駅へ時刻を伝播
        this.propagateSchedule(
          stopsArr,
          stopIdx,
          targetDep,
          flagName,
          minDep
        );
      }

      if (!asDraft) {
        this.recalcDelaySeconds();
      }

      return { ok: true };
    }

    // 突発遅延を「現在時刻」でのみ発生させ、それ以前の時刻は変えずに後ろへ伝播させる
    applyRealtimeDelayAtCurrentTime(delayDuration, currentTime, title) {
      const curIdx = this.currentStopIdx;
      const curStop = this.stops[curIdx];
      if (!curStop || curStop.cancelled) return;

      if (this.status === 'running') {
        const nextIdx = this.findNextActiveIndex(this.stops, curIdx);
        if (nextIdx < 0) return;

        // 現在走行位置から次駅までの残り時間 + delayDuration で次駅到着を算出 (過去は変更しない!)
        const nextStop = this.stops[nextIdx];
        const origPrev = this.origStops[curIdx];
        const origNext = this.origStops[nextIdx];
        const stdTravel = Math.max(30, (origNext.arr || origNext.dep) - (origPrev.dep || origPrev.arr));
        const st1 = TG.getStation(curStop.stationId);
        const st2 = TG.getStation(nextStop.stationId);
        const totalSegDist = st1 && st2 ? Math.max(0.1, Math.abs(st2.distance - st1.distance)) : 1;
        const remDist = st2 ? Math.abs(st2.distance - this.distance) : 0;
        const remRatio = Math.min(1, Math.max(0.05, remDist / totalSegDist));
        const newNextArr = Math.max(nextStop.arr + delayDuration, currentTime + delayDuration + stdTravel * remRatio);

        this.incidentPoints.push({
          time: currentTime,
          distance: this.distance,
          duration: delayDuration,
          segmentIdx: curIdx,
          title: title
        });

        // nextIdx 以降に遅延伝播
        nextStop.arr = newNextArr;
        nextStop.isDelayed = true;
        if (nextStop.pass) {
          this.propagateSchedule(this.stops, nextIdx, newNextArr, 'isDelayed', origNext.arr);
        } else {
          const nextDep = Math.max(this.origStops[nextIdx].dep || 0, newNextArr + MIN_DWELL);
          if (this.findNextActiveIndex(this.stops, nextIdx) >= 0) {
            this.propagateSchedule(this.stops, nextIdx, nextDep, 'isDelayed', this.origStops[nextIdx].dep);
          } else {
            nextStop.dep = 0;
          }
        }

        // ドラフトがあれば同様に反映
        if (this.draftStops) {
          const dNext = this.draftStops[nextIdx];
          if (dNext && !dNext.cancelled) {
            dNext.arr = Math.max(dNext.arr, newNextArr);
            dNext.isDelayed = true;
            if (dNext.pass) {
              this.propagateSchedule(this.draftStops, nextIdx, dNext.arr, 'isDelayed');
            } else if (this.findNextActiveIndex(this.draftStops, nextIdx) >= 0) {
              this.propagateSchedule(this.draftStops, nextIdx, Math.max(dNext.dep, dNext.arr + MIN_DWELL), 'isDelayed');
            }
          }
        }
      } else {
        // 駅停車中・信号待ち中: 到着時刻(過去)は維持し、発車時刻のみ現在時刻+delayDurationへ
        const baseDep = Math.max(curStop.dep || currentTime, currentTime);
        const newDep = baseDep + delayDuration;
        this.propagateSchedule(this.stops, curIdx, newDep, 'isDelayed');

        if (this.draftStops && this.draftStops[curIdx] && !this.draftStops[curIdx].cancelled) {
          const dBase = Math.max(this.draftStops[curIdx].dep || currentTime, currentTime);
          this.propagateSchedule(this.draftStops, curIdx, Math.max(dBase + delayDuration, newDep), 'isDelayed');
        }
      }

      this.delaySeconds += delayDuration;
    }

    isFullyCancelled() {
      const eff = this.getEffectiveStops();
      return eff.length > 0 && eff.every(s => s.cancelled);
    }

    isPartiallyCancelled() {
      const eff = this.getEffectiveStops();
      const hasCancel = eff.some(s => s.cancelled);
      return hasCancel && !this.isFullyCancelled();
    }

    getActiveStops(useCommitted = false) {
      const arr = useCommitted ? this.stops : this.getEffectiveStops();
      return arr.filter(s => !s.cancelled);
    }

    getCancelledStopCount() {
      return this.getEffectiveStops().filter(s => s.cancelled).length;
    }

    // 指定駅での番線取得
    getPlannedTrack(stationId) {
      const stop = this.stops.find(s => s.stationId === stationId);
      return stop ? stop.trackId : null;
    }

    getTargetTrack(stationId) {
      if (this.draftTracks && this.draftTracks[stationId]) {
        return this.draftTracks[stationId];
      }
      return this.assignedTracks[stationId] || this.getPlannedTrack(stationId);
    }

    assignTrack(stationId, trackId, asDraft = false) {
      if (asDraft) {
        this.ensureDraft();
        this.draftTracks[stationId] = trackId;
        const stop = this.draftStops.find(s => s.stationId === stationId);
        if (stop) stop.trackId = trackId;
      } else {
        this.assignedTracks[stationId] = trackId;
        const stop = this.stops.find(s => s.stationId === stationId);
        if (stop) stop.trackId = trackId;
      }
    }

    getEstimatedStopTimes(stopIdx) {
      const effStops = this.getEffectiveStops();
      const stop = effStops[stopIdx];
      if (!stop || stop.cancelled) return null;
      return {
        stationId: stop.stationId,
        arr: stop.arr > 0 ? stop.arr : stop.dep,
        dep: stop.dep > 0 ? stop.dep : null,
        trackId: this.getTargetTrack(stop.stationId),
        pass: !!stop.pass
      };
    }

    toggleHold() {
      this.holdDeparture = !this.holdDeparture;
      return this.holdDeparture;
    }

    getCurrentStop() {
      return this.stops[this.currentStopIdx];
    }

    getNextStop() {
      for (let i = this.currentStopIdx + 1; i < this.stops.length; i++) {
        if (!this.stops[i].cancelled) return this.stops[i];
      }
      return null;
    }

    isFinished() {
      return this.status === 'arrived' || this.status === 'cancelled';
    }

    // スコア計算用の実遅延秒数 (計画との差分)
    getTotalDelayForScore() {
      if (this.status === 'cancelled' || this.isFullyCancelled()) return 0;
      if (this.status === 'arrived') {
        return Math.max(0, this.finalArrivalDelay || 0);
      }
      const curStop = this.getCurrentStop();
      const origStop = curStop ? this.origStops.find(s => s.stationId === curStop.stationId) : null;
      if (!curStop || !origStop) return Math.max(0, this.delaySeconds);
      const plan = origStop.dep > 0 ? origStop.dep : origStop.arr;
      const cur = curStop.dep > 0 ? curStop.dep : curStop.arr;
      return Math.max(this.delaySeconds, Math.max(0, cur - plan));
    }

    // 遅延判定 (セグメント描画用: 計画時刻より5秒超遅れているか)
    isStopDelayedFromPlan(stopIdx) {
      const eff = this.getEffectiveStops();
      const s = eff[stopIdx];
      const o = this.origStops[stopIdx];
      if (!s || !o || s.cancelled) return false;
      if (s.isDelayed) return true;
      const arrDiff = (s.arr > 0 && o.origArr > 0) ? (s.arr - o.origArr) : 0;
      const depDiff = (s.dep > 0 && o.origDep > 0) ? (s.dep - o.origDep) : 0;
      return arrDiff > 5 || depDiff > 5;
    }

    getDelayDisplay() {
      if (this.isFullyCancelled()) return '運休';
      const curStop = this.getCurrentStop();
      if (!curStop) return '定時';
      const origStop = this.origStops.find(s => s.stationId === curStop.stationId);
      if (!origStop) return '定時';

      const eff = this.getEffectiveStops();
      const effStop = eff.find(s => s.stationId === curStop.stationId) || curStop;

      const planTime = origStop.dep > 0 ? origStop.dep : origStop.arr;
      const actualTime = effStop.dep > 0 ? effStop.dep : effStop.arr;
      const totalDelay = Math.max(this.delaySeconds, Math.max(0, actualTime - planTime));

      if (totalDelay <= 30) return '定時';
      const m = Math.floor(totalDelay / 60);
      const s = Math.round(totalDelay % 60);
      if (m > 0 && s > 0) return `+${m}分${s}秒`;
      if (m > 0) return `+${m}分`;
      return `+${s}秒`;
    }

    getStatusLabel() {
      if (this.status === 'cancelled' || this.isFullyCancelled()) return '全区間運休';
      switch (this.status) {
        case 'scheduled': return '始発待機';
        case 'running': return '走行中';
        case 'waiting_signal':
          return this.waitingReason ? `信号待ち(${this.waitingReason})` : '信号待ち(赤)';
        case 'stopped':
          return this.holdDeparture ? '抑止中(指令)' : '停車中';
        case 'arrived': return '終着';
        case 'incident': return '事故停止';
        default: return this.status;
      }
    }
  }

  TG.getStation = function(id) {
    return TG.CONFIG.STATIONS.find(s => s.id === id);
  };

  TG.getStationIndex = function(id) {
    return TG.CONFIG.STATIONS.findIndex(s => s.id === id);
  };

  TG.getPlatform = function(platformId) {
    for (const st of TG.CONFIG.STATIONS) {
      const p = st.platforms.find(plat => plat.id === platformId);
      if (p) return { ...p, station: st };
    }
    return null;
  };

  // 博多〜熊本の鹿児島本線は全区間複線。
  TG.isSingleTrackDistance = function(distance) {
    return false;
  };

  TG.formatTime = function(sec) {
    const s = Math.floor(sec);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sc = s % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sc).padStart(2, '0')}`;
  };

  TG.formatTimeShort = function(sec) {
    if (!sec) return '--:--';
    const s = Math.floor(sec);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  TG.parseTime = function(str) {
    if (!str) return null;

    const value = str.trim();

    // HH:MM または HH:MM:SS
    if (!/^\d{1,3}:\d{2}(?::\d{2})?$/.test(value)) {
      return null;
    }

    const parts = value.split(':').map(Number);

    if (!parts.every(Number.isInteger)) {
      return null;
    }

    const h = parts[0];
    const m = parts[1];
    const s = parts.length === 3 ? parts[2] : 0;

    if (h < 0 || m < 0 || m >= 60 || s < 0 || s >= 60) {
      return null;
    }

    return h * 3600 + m * 60 + s;
  };

  TG.Train = Train;

})(window.TrainGame);

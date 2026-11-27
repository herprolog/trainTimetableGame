/**
 * config.js - 東海道本線・伊東線・伊豆急行線 (全41駅)
 * 1時間周期のパターンダイヤ・折り返し・接続定義
 */
window.TrainGame = window.TrainGame || {};
const TrainGame = window.TrainGame;

(function() {
  'use strict';

  const STATIONS = [
    // 複線区間 (東京〜熱海 21駅)
    { id: 'tokyo', name: '東京', shortName: '東京', distance: 0.0, isMajor: true, trackType: 'double',
      platforms: [
        { id: 'TY-1', name: '8番線', direction: 'both' },
        { id: 'TY-2', name: '9番線', direction: 'both' },
        { id: 'TY-3', name: '10番線', direction: 'both' }
      ] },
    { id: 'shimbashi', name: '新橋', shortName: '新橋', distance: 1.9, trackType: 'double',
      platforms: [{ id: 'SB-1', name: '1番線', direction: 'down' }, { id: 'SB-2', name: '2番線', direction: 'up' }] },
    { id: 'shinagawa', name: '品川', shortName: '品川', distance: 6.8, isMajor: true, trackType: 'double',
      platforms: [
        { id: 'SG-1', name: '11番線(下本)', direction: 'down' },
        { id: 'SG-2', name: '12番線(下待)', direction: 'down' },
        { id: 'SG-3', name: '13番線(上本)', direction: 'up' },
        { id: 'SG-4', name: '14番線(上待)', direction: 'up' }
      ] },
    { id: 'kawasaki', name: '川崎', shortName: '川崎', distance: 18.2, trackType: 'double',
      platforms: [{ id: 'KW-1', name: '1番線', direction: 'down' }, { id: 'KW-2', name: '2番線', direction: 'up' }] },
    { id: 'yokohama', name: '横浜', shortName: '横浜', distance: 28.8, isMajor: true, trackType: 'double',
      platforms: [
        { id: 'YK-1', name: '5番線(下本)', direction: 'down' },
        { id: 'YK-2', name: '6番線(下待)', direction: 'down' },
        { id: 'YK-3', name: '7番線(上本)', direction: 'up' },
        { id: 'YK-4', name: '8番線(上待)', direction: 'up' }
      ] },
    { id: 'totsuka', name: '戸塚', shortName: '戸塚', distance: 40.9, trackType: 'double',
      platforms: [{ id: 'TT-1', name: '1番線', direction: 'down' }, { id: 'TT-2', name: '2番線', direction: 'up' }] },
    { id: 'ofuna', name: '大船', shortName: '大船', distance: 46.5, isMajor: true, trackType: 'double',
      platforms: [
        { id: 'OF-1', name: '1番線(下本)', direction: 'down' },
        { id: 'OF-2', name: '2番線(下待)', direction: 'down' },
        { id: 'OF-3', name: '3番線(上本)', direction: 'up' },
        { id: 'OF-4', name: '4番線(上待)', direction: 'up' }
      ] },
    { id: 'fujisawa', name: '藤沢', shortName: '藤沢', distance: 51.1, trackType: 'double',
      platforms: [{ id: 'FS-1', name: '1番線', direction: 'down' }, { id: 'FS-2', name: '2番線', direction: 'up' }] },
    { id: 'tsujido', name: '辻堂', shortName: '辻堂', distance: 54.8, trackType: 'double',
      platforms: [{ id: 'TD-1', name: '1番線', direction: 'down' }, { id: 'TD-2', name: '2番線', direction: 'up' }] },
    { id: 'chigasaki', name: '茅ヶ崎', shortName: '茅ヶ崎', distance: 58.6, trackType: 'double',
      platforms: [{ id: 'CG-1', name: '1番線', direction: 'down' }, { id: 'CG-2', name: '2番線', direction: 'up' }] },
    { id: 'hiratsuka', name: '平塚', shortName: '平塚', distance: 63.8, isMajor: true, trackType: 'double',
      platforms: [
        { id: 'HT-1', name: '1番線(下待)', direction: 'down' },
        { id: 'HT-2', name: '2番線(下本)', direction: 'down' },
        { id: 'HT-3', name: '3番線(上本)', direction: 'up' },
        { id: 'HT-4', name: '4番線(上待)', direction: 'up' }
      ] },
    { id: 'oiso', name: '大磯', shortName: '大磯', distance: 67.8, trackType: 'double',
      platforms: [{ id: 'OI-1', name: '1番線', direction: 'down' }, { id: 'OI-2', name: '2番線', direction: 'up' }] },
    { id: 'ninomiya', name: '二宮', shortName: '二宮', distance: 73.1, trackType: 'double',
      platforms: [{ id: 'NM-1', name: '1番線', direction: 'down' }, { id: 'NM-2', name: '2番線', direction: 'up' }] },
    { id: 'kozu', name: '国府津', shortName: '国府津', distance: 77.7, isMajor: true, trackType: 'double',
      platforms: [
        { id: 'KZ-1', name: '1番線(下待)', direction: 'down' },
        { id: 'KZ-2', name: '2番線(下本)', direction: 'down' },
        { id: 'KZ-3', name: '3番線(上本)', direction: 'up' },
        { id: 'KZ-4', name: '4番線(上待)', direction: 'up' }
      ] },
    { id: 'kamonomiya', name: '鴨宮', shortName: '鴨宮', distance: 80.8, trackType: 'double',
      platforms: [{ id: 'KM-1', name: '1番線', direction: 'down' }, { id: 'KM-2', name: '2番線', direction: 'up' }] },
    { id: 'odawara', name: '小田原', shortName: '小田原', distance: 83.9, isMajor: true, trackType: 'double',
      platforms: [
        { id: 'OD-1', name: '3番線(下本)', direction: 'down' },
        { id: 'OD-2', name: '4番線(下待)', direction: 'down' },
        { id: 'OD-3', name: '5番線(上本)', direction: 'up' },
        { id: 'OD-4', name: '6番線(上待)', direction: 'up' }
      ] },
    { id: 'hayakawa', name: '早川', shortName: '早川', distance: 86.0, trackType: 'double',
      platforms: [{ id: 'HY-1', name: '1番線', direction: 'down' }, { id: 'HY-2', name: '2番線', direction: 'up' }] },
    { id: 'nebukawa', name: '根府川', shortName: '根府川', distance: 90.4, trackType: 'double',
      platforms: [{ id: 'NB-1', name: '1番線', direction: 'down' }, { id: 'NB-2', name: '2番線(中線)', direction: 'both' }, { id: 'NB-3', name: '3番線', direction: 'up' }] },
    { id: 'manazuru', name: '真鶴', shortName: '真鶴', distance: 95.8, trackType: 'double',
      platforms: [{ id: 'MZ-1', name: '1番線', direction: 'down' }, { id: 'MZ-2', name: '2番線', direction: 'up' }] },
    { id: 'yugawara', name: '湯河原', shortName: '湯河原', distance: 99.1, trackType: 'double',
      platforms: [{ id: 'YG-1', name: '1番線', direction: 'down' }, { id: 'YG-2', name: '2番線', direction: 'up' }] },
    { id: 'atami', name: '熱海', shortName: '熱海', distance: 104.6, isMajor: true, trackType: 'double',
      platforms: [
        { id: 'AT-1', name: '1番線(伊東線)', direction: 'both' },
        { id: 'AT-2', name: '2番線(下本)', direction: 'down' },
        { id: 'AT-3', name: '3番線(上本)', direction: 'up' },
        { id: 'AT-4', name: '4番線(伊東待)', direction: 'both' }
      ] },

    // 単線区間 (熱海〜伊豆急下田 20駅)
    { id: 'kinomiya', name: '来宮', shortName: '来宮', distance: 106.2, trackType: 'single', canPass: false,
      platforms: [{ id: 'KN-1', name: '1番線', direction: 'both' }] },
    { id: 'izu_taga', name: '伊豆多賀', shortName: '伊豆多賀', distance: 110.6, trackType: 'single', canPass: true,
      platforms: [{ id: 'TG-1', name: '1番線(交換)', direction: 'both' }, { id: 'TG-2', name: '2番線(交換)', direction: 'both' }] },
    { id: 'ajiro', name: '網代', shortName: '網代', distance: 113.3, trackType: 'single', canPass: true,
      platforms: [{ id: 'AJ-1', name: '1番線(交換)', direction: 'both' }, { id: 'AJ-2', name: '2番線(交換)', direction: 'both' }] },
    { id: 'usami', name: '宇佐美', shortName: '宇佐美', distance: 117.6, trackType: 'single', canPass: true,
      platforms: [{ id: 'US-1', name: '1番線(交換)', direction: 'both' }, { id: 'US-2', name: '2番線(交換)', direction: 'both' }] },
    { id: 'ito', name: '伊東', shortName: '伊東', distance: 121.5, isMajor: true, trackType: 'single', canPass: true,
      platforms: [{ id: 'IT-1', name: '1番線', direction: 'both' }, { id: 'IT-2', name: '2番線', direction: 'both' }, { id: 'IT-3', name: '3番線', direction: 'both' }] },
    { id: 'minami_ito', name: '南伊東', shortName: '南伊東', distance: 123.5, trackType: 'single', canPass: false,
      platforms: [{ id: 'MI-1', name: '1番線', direction: 'both' }] },
    { id: 'kawana', name: '川奈', shortName: '川奈', distance: 127.6, trackType: 'single', canPass: true,
      platforms: [{ id: 'KWN-1', name: '1番線(交換)', direction: 'both' }, { id: 'KWN-2', name: '2番線(交換)', direction: 'both' }] },
    { id: 'futo', name: '富戸', shortName: '富戸', distance: 133.0, trackType: 'single', canPass: true,
      platforms: [{ id: 'FT-1', name: '1番線(交換)', direction: 'both' }, { id: 'FT-2', name: '2番線(交換)', direction: 'both' }] },
    { id: 'jogasaki', name: '城ヶ崎海岸', shortName: '城ヶ崎', distance: 136.3, trackType: 'single', canPass: false,
      platforms: [{ id: 'JG-1', name: '1番線', direction: 'both' }] },
    { id: 'izu_kogen', name: '伊豆高原', shortName: '伊豆高原', distance: 137.4, isMajor: true, trackType: 'single', canPass: true,
      platforms: [{ id: 'IK-1', name: '1番線(本線)', direction: 'both' }, { id: 'IK-2', name: '2番線(待避)', direction: 'both' }, { id: 'IK-3', name: '3番線', direction: 'both' }] },
    { id: 'izu_okawa', name: '伊豆大川', shortName: '伊豆大川', distance: 142.2, trackType: 'single', canPass: true,
      platforms: [{ id: 'IO-1', name: '1番線(交換)', direction: 'both' }, { id: 'IO-2', name: '2番線(交換)', direction: 'both' }] },
    { id: 'izu_hokukawa', name: '伊豆北川', shortName: '伊豆北川', distance: 144.1, trackType: 'single', canPass: false,
      platforms: [{ id: 'IH-1', name: '1番線', direction: 'both' }] },
    { id: 'izu_atagawa', name: '伊豆熱川', shortName: '伊豆熱川', distance: 146.7, trackType: 'single', canPass: true,
      platforms: [{ id: 'IA-1', name: '1番線(交換)', direction: 'both' }, { id: 'IA-2', name: '2番線(交換)', direction: 'both' }] },
    { id: 'katase_shirata', name: '片瀬白田', shortName: '片瀬白田', distance: 148.9, trackType: 'single', canPass: true,
      platforms: [{ id: 'KS-1', name: '1番線(交換)', direction: 'both' }, { id: 'KS-2', name: '2番線(交換)', direction: 'both' }] },
    { id: 'izu_inatori', name: '伊豆稲取', shortName: '伊豆稲取', distance: 152.9, trackType: 'single', canPass: true,
      platforms: [{ id: 'IN-1', name: '1番線(交換)', direction: 'both' }, { id: 'IN-2', name: '2番線(交換)', direction: 'both' }] },
    { id: 'imaihama', name: '今井浜海岸', shortName: '今井浜', distance: 156.4, trackType: 'single', canPass: false,
      platforms: [{ id: 'IM-1', name: '1番線', direction: 'both' }] },
    { id: 'kawazu', name: '河津', shortName: '河津', distance: 158.4, trackType: 'single', canPass: true,
      platforms: [{ id: 'KWZ-1', name: '1番線(交換)', direction: 'both' }, { id: 'KWZ-2', name: '2番線(交換)', direction: 'both' }] },
    { id: 'inazusa', name: '稲梓', shortName: '稲梓', distance: 163.6, trackType: 'single', canPass: true,
      platforms: [{ id: 'IZ-1', name: '1番線(交換)', direction: 'both' }, { id: 'IZ-2', name: '2番線(交換)', direction: 'both' }] },
    { id: 'rendaiji', name: '蓮台寺', shortName: '蓮台寺', distance: 167.3, trackType: 'single', canPass: true,
      platforms: [{ id: 'RD-1', name: '1番線(交換)', direction: 'both' }, { id: 'RD-2', name: '2番線(交換)', direction: 'both' }] },
    { id: 'shimoda', name: '伊豆急下田', shortName: '伊豆急下田', distance: 170.2, isMajor: true, trackType: 'single', canPass: true,
      platforms: [{ id: 'SM-1', name: '1番線', direction: 'both' }, { id: 'SM-2', name: '2番線', direction: 'both' }, { id: 'SM-3', name: '3番線', direction: 'both' }] }
  ];

  const TRAIN_TYPES = {
    local: {
      name: '普通',
      color: '#111827',
      badgeBg: 'rgba(17, 24, 39, 0.08)',
      speed: 78,
      stopDuration: 35,
      minTurnaroundTime: 120 // 普通折り返し最低2分
    },
    rapid: {
      name: '快速',
      color: '#111827',
      badgeBg: 'rgba(37, 99, 235, 0.12)',
      speed: 95,
      stopDuration: 40,
      passSpeed: 82,
      minTurnaroundTime: 300 // 快速折り返し最低5分
    },
    express: {
      name: '特急踊り子',
      color: '#111827',
      badgeBg: 'rgba(220, 38, 38, 0.12)',
      speed: 110,
      stopDuration: 45,
      passSpeed: 96,
      minTurnaroundTime: 300 // 特急折り返し最低5分
    }
  };

  // 種別ごとの標準通過駅セット
  const RAPID_PASS_STATIONS = new Set([
    'tsujido', 'oiso', 'ninomiya', 'kamonomiya', 'hayakawa', 'nebukawa', 'manazuru'
  ]);

  const EXPRESS_PASS_STATIONS = new Set([
    'shimbashi', 'kawasaki', 'totsuka', 'fujisawa', 'tsujido', 'chigasaki',
    'hiratsuka', 'oiso', 'ninomiya', 'kozu', 'kamonomiya',
    'hayakawa', 'nebukawa', 'manazuru',
    'kinomiya', 'izu_taga', 'ajiro', 'usami', 'minami_ito', 'kawana',
    'futo', 'jogasaki', 'izu_okawa', 'izu_hokukawa', 'katase_shirata',
    'imaihama', 'inazusa', 'rendaiji'
  ]);

  function getDefaultTrackForStation(station, direction, isWaitTrack) {
    const plats = station.platforms;
    if (plats.length === 1) return plats[0].id;
    // 複線区間は方向一致する番線から選択
    const dirPlats = plats.filter(p => p.direction === direction || p.direction === 'both');
    const candidates = dirPlats.length > 0 ? dirPlats : plats;
    if (isWaitTrack) {
      const waitPlat = candidates.find(p => p.name.includes('待') || p.name.includes('交換'));
      if (waitPlat) return waitPlat.id;
      return candidates[Math.min(1, candidates.length - 1)].id;
    }
    const mainPlat = candidates.find(p => p.name.includes('本'));
    if (mainPlat) return mainPlat.id;
    if (station.trackType === 'single' && candidates.length >= 2) {
      return direction === 'down' ? candidates[0].id : candidates[1].id;
    }
    return candidates[0].id;
  }

  /**
   * 連続する全駅を含む正確な時刻表stopsを生成する
   * - 全駅がstopsに含まれるため、待避駅追加（通過->停車）や複線追突検知が正確に行える
   */
  function buildCycleStops({
    fromId,
    toId,
    direction,
    type,
    startDepSec,
    passSet = null,
    dwellOverrides = {},
    trackOverrides = {}
  }) {
    const startIdx = STATIONS.findIndex(s => s.id === fromId);
    const endIdx = STATIONS.findIndex(s => s.id === toId);
    if (startIdx < 0 || endIdx < 0) return [];

    const step = startIdx <= endIdx ? 1 : -1;
    const defaultPassSet = passSet || (type === 'rapid' ? RAPID_PASS_STATIONS : type === 'express' ? EXPRESS_PASS_STATIONS : new Set());

    const stops = [];
    let currentTime = startDepSec;

    for (let idx = startIdx; ; idx += step) {
      const st = STATIONS[idx];
      const isFirst = idx === startIdx;
      const isLast = idx === endIdx;
      const isPass = !isFirst && !isLast && defaultPassSet.has(st.id);

      let arr = 0;
      let dep = 0;

      if (isFirst) {
        arr = 0;
        dep = currentTime;
      } else {
        const prevSt = STATIONS[idx - step];
        const distKm = Math.abs(st.distance - prevSt.distance);
        const isSingle = st.distance > 104.6 || prevSt.distance > 104.6;

        let avgSpeed;
        if (isSingle) {
          avgSpeed = type === 'express' ? 62 : 52;
        } else {
          avgSpeed = type === 'express' ? 92 : type === 'rapid' ? 80 : 66;
        }

        let travelSec = (distKm / avgSpeed) * 3600;
        const prevPass = stops[stops.length - 1].pass;
        if (!prevPass) travelSec += 20;
        if (!isPass) travelSec += 20;
        // 30秒単位に丸め（最小90秒）
        travelSec = Math.max(90, Math.round(travelSec / 30) * 30);

        arr = currentTime + travelSec;
        if (isLast) {
          dep = 0;
        } else if (isPass) {
          dep = arr;
        } else {
          const defaultDwell = st.isMajor ? 60 : 40;
          const dwell = dwellOverrides[st.id] !== undefined ? dwellOverrides[st.id] : defaultDwell;
          dep = arr + dwell;
        }
        currentTime = dep || arr;
      }

      const dwellVal = dep > 0 && arr > 0 ? dep - arr : 0;
      const trackId = trackOverrides[st.id] || getDefaultTrackForStation(st, direction, dwellVal >= 150);

      stops.push({
        stationId: st.id,
        arr: arr,
        dep: dep,
        trackId: trackId,
        pass: isPass,
        origPass: isPass,
        cancelled: false
      });

      if (isLast) break;
    }

    return stops;
  }

  const START_TIME = 8 * 3600; // 08:00:00

  function tAt(minOffset) {
    return START_TIME + minOffset * 60;
  }

  // ==========================================
  // 難易度別パターンダイヤ定義
  // 実在の東海道・伊東・伊豆急線を参考に、普通本数 > 快速本数
  // 折り返しに余裕（10〜25分）を持たせて定義
  // ==========================================
  const DIFFICULTY_PATTERNS = {
    // 1. 初級 (8本/時: 普通6本 + 特急2本)
    easy: [
      {
        patternKey: 'E_D_LOC1',
        baseId: 1520,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'down',
        turnaround: { targetKey: 'E_U_LOC1', cycleOffset: 1 },
        stops: buildCycleStops({
          fromId: 'tokyo', toId: 'odawara', direction: 'down', type: 'local',
          startDepSec: tAt(2),
          trackOverrides: { tokyo: 'TY-1', odawara: 'OD-2' }
        })
      },
      {
        patternKey: 'E_D_LOC2',
        baseId: 1540,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'down',
        turnaround: { targetKey: 'E_U_LOC2', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'tokyo', toId: 'atami', direction: 'down', type: 'local',
          startDepSec: tAt(32),
          trackOverrides: { tokyo: 'TY-2', atami: 'AT-2' }
        })
      },
      {
        patternKey: 'E_D_EXP1',
        baseId: 3020,
        nameTpl: '踊り子{N}号',
        type: 'express',
        direction: 'down',
        turnaround: { targetKey: 'E_U_EXP1', cycleOffset: 3 },
        stops: buildCycleStops({
          fromId: 'tokyo', toId: 'shimoda', direction: 'down', type: 'express',
          startDepSec: tAt(45),
          dwellOverrides: { ito: 120, izu_kogen: 120 },
          trackOverrides: { tokyo: 'TY-3', atami: 'AT-2', shimoda: 'SM-1' }
        })
      },
      {
        patternKey: 'E_D_IZU1',
        baseId: 5620,
        nameTpl: '伊豆普通{ID}',
        type: 'local',
        direction: 'down',
        turnaround: { targetKey: 'E_U_IZU1', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'atami', toId: 'shimoda', direction: 'down', type: 'local',
          startDepSec: tAt(10),
          dwellOverrides: { ito: 180, izu_kogen: 180 },
          trackOverrides: { atami: 'AT-1', shimoda: 'SM-2' }
        })
      },
      {
        patternKey: 'E_U_LOC1',
        baseId: 1521,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'up',
        turnaround: { targetKey: 'E_D_LOC1', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'odawara', toId: 'tokyo', direction: 'up', type: 'local',
          startDepSec: tAt(40),
          trackOverrides: { odawara: 'OD-3', tokyo: 'TY-1' }
        })
      },
      {
        patternKey: 'E_U_LOC2',
        baseId: 1541,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'up',
        turnaround: { targetKey: 'E_D_LOC2', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'atami', toId: 'tokyo', direction: 'up', type: 'local',
          startDepSec: tAt(25),
          trackOverrides: { atami: 'AT-3', tokyo: 'TY-2' }
        })
      },
      {
        patternKey: 'E_U_EXP1',
        baseId: 3021,
        nameTpl: '踊り子{N}号',
        type: 'express',
        direction: 'up',
        turnaround: { targetKey: 'E_D_EXP1', cycleOffset: 3 },
        stops: buildCycleStops({
          fromId: 'shimoda', toId: 'tokyo', direction: 'up', type: 'express',
          startDepSec: tAt(25),
          dwellOverrides: { izu_kogen: 120, ito: 120 },
          trackOverrides: { shimoda: 'SM-1', atami: 'AT-3', tokyo: 'TY-3' }
        })
      },
      {
        patternKey: 'E_U_IZU1',
        baseId: 5621,
        nameTpl: '伊豆普通{ID}',
        type: 'local',
        direction: 'up',
        turnaround: { targetKey: 'E_D_IZU1', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'shimoda', toId: 'atami', direction: 'up', type: 'local',
          startDepSec: tAt(55),
          dwellOverrides: { kawazu: 120, izu_kogen: 180, ito: 180, izu_taga: 180 },
          trackOverrides: { shimoda: 'SM-3', atami: 'AT-4' }
        })
      }
    ],

    // 2. 中級 (12本/時: 普通8本 + 快速2本 + 特急2本)
    normal: [
      {
        patternKey: 'N_D_LOC1',
        baseId: 1520,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'down',
        turnaround: { targetKey: 'N_U_LOC1', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'tokyo', toId: 'odawara', direction: 'down', type: 'local',
          startDepSec: tAt(0),
          dwellOverrides: { hiratsuka: 300 }, // 快速待避
          trackOverrides: { tokyo: 'TY-1', hiratsuka: 'HT-1', odawara: 'OD-2' }
        })
      },
      {
        patternKey: 'N_D_RAP1',
        baseId: 3520,
        nameTpl: '快速アクティー{N}号',
        type: 'rapid',
        direction: 'down',
        turnaround: { targetKey: 'N_U_RAP1', cycleOffset: 2 },
        connections: [{ targetKey: 'N_D_IZU1', cycleOffset: 2, stationId: 'atami' }],
        stops: buildCycleStops({
          fromId: 'tokyo', toId: 'atami', direction: 'down', type: 'rapid',
          startDepSec: tAt(10),
          trackOverrides: { tokyo: 'TY-2', hiratsuka: 'HT-2', atami: 'AT-2' }
        })
      },
      {
        patternKey: 'N_D_LOC2',
        baseId: 1540,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'down',
        turnaround: { targetKey: 'N_U_LOC2', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'tokyo', toId: 'atami', direction: 'down', type: 'local',
          startDepSec: tAt(20),
          dwellOverrides: { ofuna: 240, kozu: 240 }, // 特急待避
          trackOverrides: { tokyo: 'TY-1', ofuna: 'OF-2', kozu: 'KZ-1', atami: 'AT-2' }
        })
      },
      {
        patternKey: 'N_D_EXP1',
        baseId: 3020,
        nameTpl: '踊り子{N}号',
        type: 'express',
        direction: 'down',
        turnaround: { targetKey: 'N_U_EXP1', cycleOffset: 3 },
        stops: buildCycleStops({
          fromId: 'tokyo', toId: 'shimoda', direction: 'down', type: 'express',
          startDepSec: tAt(32),
          dwellOverrides: { ito: 120, izu_kogen: 150 },
          trackOverrides: { tokyo: 'TY-3', atami: 'AT-1', shimoda: 'SM-1' }
        })
      },
      {
        patternKey: 'N_D_LOC3',
        baseId: 1560,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'down',
        turnaround: { targetKey: 'N_U_LOC3', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'tokyo', toId: 'odawara', direction: 'down', type: 'local',
          startDepSec: tAt(40),
          trackOverrides: { tokyo: 'TY-2', odawara: 'OD-2' }
        })
      },
      {
        patternKey: 'N_D_IZU1',
        baseId: 5620,
        nameTpl: '伊豆普通{ID}',
        type: 'local',
        direction: 'down',
        turnaround: { targetKey: 'N_U_IZU1', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'atami', toId: 'shimoda', direction: 'down', type: 'local',
          startDepSec: tAt(2),
          dwellOverrides: { ajiro: 180, ito: 240, izu_kogen: 240, kawazu: 150 },
          trackOverrides: { atami: 'AT-1', ajiro: 'AJ-1', ito: 'IT-2', izu_kogen: 'IK-2', shimoda: 'SM-2' }
        })
      },
      // 上り
      {
        patternKey: 'N_U_LOC1',
        baseId: 1521,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'up',
        turnaround: { targetKey: 'N_D_LOC1', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'odawara', toId: 'tokyo', direction: 'up', type: 'local',
          startDepSec: tAt(5),
          trackOverrides: { odawara: 'OD-4', tokyo: 'TY-1' }
        })
      },
      {
        patternKey: 'N_U_LOC2',
        baseId: 1541,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'up',
        turnaround: { targetKey: 'N_D_LOC2', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'atami', toId: 'tokyo', direction: 'up', type: 'local',
          startDepSec: tAt(22),
          dwellOverrides: { hiratsuka: 300 }, // 快速待避
          trackOverrides: { atami: 'AT-3', hiratsuka: 'HT-4', tokyo: 'TY-2' }
        })
      },
      {
        patternKey: 'N_U_RAP1',
        baseId: 3521,
        nameTpl: '快速アクティー{N}号',
        type: 'rapid',
        direction: 'up',
        turnaround: { targetKey: 'N_D_RAP1', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'atami', toId: 'tokyo', direction: 'up', type: 'rapid',
          startDepSec: tAt(42),
          trackOverrides: { atami: 'AT-3', hiratsuka: 'HT-3', tokyo: 'TY-3' }
        })
      },
      {
        patternKey: 'N_U_LOC3',
        baseId: 1561,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'up',
        turnaround: { targetKey: 'N_D_LOC3', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'odawara', toId: 'tokyo', direction: 'up', type: 'local',
          startDepSec: tAt(45),
          trackOverrides: { odawara: 'OD-4', tokyo: 'TY-1' }
        })
      },
      {
        patternKey: 'N_U_EXP1',
        baseId: 3021,
        nameTpl: '踊り子{N}号',
        type: 'express',
        direction: 'up',
        turnaround: { targetKey: 'N_D_EXP1', cycleOffset: 3 },
        stops: buildCycleStops({
          fromId: 'shimoda', toId: 'tokyo', direction: 'up', type: 'express',
          startDepSec: tAt(12),
          dwellOverrides: { izu_kogen: 150, ito: 180 },
          trackOverrides: { shimoda: 'SM-1', atami: 'AT-3', tokyo: 'TY-3' }
        })
      },
      {
        patternKey: 'N_U_IZU1',
        baseId: 5621,
        nameTpl: '伊豆普通{ID}',
        type: 'local',
        direction: 'up',
        turnaround: { targetKey: 'N_D_IZU1', cycleOffset: 2 },
        connections: [{ targetKey: 'N_U_RAP1', cycleOffset: 2, stationId: 'atami' }],
        stops: buildCycleStops({
          fromId: 'shimoda', toId: 'atami', direction: 'up', type: 'local',
          startDepSec: tAt(42),
          dwellOverrides: { izu_kogen: 180, ito: 240, ajiro: 180 },
          trackOverrides: { shimoda: 'SM-3', atami: 'AT-4' }
        })
      }
    ],

    // 3. 上級 (16本/時: 普通12本 + 快速2本 + 特急2本)
    hard: [
      {
        patternKey: 'H_D_LOC1',
        baseId: 1510,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'down',
        turnaround: { targetKey: 'H_U_LOC1', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'tokyo', toId: 'atami', direction: 'down', type: 'local',
          startDepSec: tAt(0),
          dwellOverrides: { hiratsuka: 300 },
          trackOverrides: { tokyo: 'TY-1', hiratsuka: 'HT-1', atami: 'AT-2' }
        })
      },
      {
        patternKey: 'H_D_RAP1',
        baseId: 3520,
        nameTpl: '快速アクティー{N}号',
        type: 'rapid',
        direction: 'down',
        turnaround: { targetKey: 'H_U_RAP1', cycleOffset: 2 },
        connections: [{ targetKey: 'H_D_IZU2', cycleOffset: 2, stationId: 'atami' }],
        stops: buildCycleStops({
          fromId: 'tokyo', toId: 'atami', direction: 'down', type: 'rapid',
          startDepSec: tAt(10),
          trackOverrides: { tokyo: 'TY-2', hiratsuka: 'HT-2', atami: 'AT-2' }
        })
      },
      {
        patternKey: 'H_D_LOC2',
        baseId: 1530,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'down',
        turnaround: { targetKey: 'H_U_LOC2', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'tokyo', toId: 'odawara', direction: 'down', type: 'local',
          startDepSec: tAt(15),
          dwellOverrides: { ofuna: 240 },
          trackOverrides: { tokyo: 'TY-1', ofuna: 'OF-2', odawara: 'OD-2' }
        })
      },
      {
        patternKey: 'H_D_EXP1',
        baseId: 3020,
        nameTpl: '踊り子{N}号',
        type: 'express',
        direction: 'down',
        turnaround: { targetKey: 'H_U_EXP1', cycleOffset: 3 },
        stops: buildCycleStops({
          fromId: 'tokyo', toId: 'shimoda', direction: 'down', type: 'express',
          startDepSec: tAt(25),
          dwellOverrides: { ito: 150, izu_kogen: 150 },
          trackOverrides: { tokyo: 'TY-3', atami: 'AT-1', shimoda: 'SM-1' }
        })
      },
      {
        patternKey: 'H_D_LOC3',
        baseId: 1550,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'down',
        turnaround: { targetKey: 'H_U_LOC3', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'tokyo', toId: 'atami', direction: 'down', type: 'local',
          startDepSec: tAt(32),
          trackOverrides: { tokyo: 'TY-2', atami: 'AT-2' }
        })
      },
      {
        patternKey: 'H_D_LOC4',
        baseId: 1570,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'down',
        turnaround: { targetKey: 'H_U_LOC4', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'tokyo', toId: 'odawara', direction: 'down', type: 'local',
          startDepSec: tAt(45),
          trackOverrides: { tokyo: 'TY-1', odawara: 'OD-2' }
        })
      },
      {
        patternKey: 'H_D_IZU1',
        baseId: 5610,
        nameTpl: '伊豆普通{ID}',
        type: 'local',
        direction: 'down',
        turnaround: { targetKey: 'H_U_IZU1', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'atami', toId: 'shimoda', direction: 'down', type: 'local',
          startDepSec: tAt(5),
          dwellOverrides: { ajiro: 180, ito: 240, izu_kogen: 240 },
          trackOverrides: { atami: 'AT-1', shimoda: 'SM-2' }
        })
      },
      {
        patternKey: 'H_D_IZU2',
        baseId: 5630,
        nameTpl: '伊豆普通{ID}',
        type: 'local',
        direction: 'down',
        turnaround: { targetKey: 'H_U_IZU2', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'atami', toId: 'shimoda', direction: 'down', type: 'local',
          startDepSec: tAt(35),
          dwellOverrides: { usami: 180, ito: 240, izu_atagawa: 180 },
          trackOverrides: { atami: 'AT-4', shimoda: 'SM-3' }
        })
      },
      // 上り
      {
        patternKey: 'H_U_LOC1',
        baseId: 1511,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'up',
        turnaround: { targetKey: 'H_D_LOC1', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'atami', toId: 'tokyo', direction: 'up', type: 'local',
          startDepSec: tAt(5),
          dwellOverrides: { hiratsuka: 300 },
          trackOverrides: { atami: 'AT-3', hiratsuka: 'HT-4', tokyo: 'TY-1' }
        })
      },
      {
        patternKey: 'H_U_LOC2',
        baseId: 1531,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'up',
        turnaround: { targetKey: 'H_D_LOC2', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'odawara', toId: 'tokyo', direction: 'up', type: 'local',
          startDepSec: tAt(18),
          trackOverrides: { odawara: 'OD-4', tokyo: 'TY-2' }
        })
      },
      {
        patternKey: 'H_U_RAP1',
        baseId: 3521,
        nameTpl: '快速アクティー{N}号',
        type: 'rapid',
        direction: 'up',
        turnaround: { targetKey: 'H_D_RAP1', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'atami', toId: 'tokyo', direction: 'up', type: 'rapid',
          startDepSec: tAt(25),
          trackOverrides: { atami: 'AT-3', hiratsuka: 'HT-3', tokyo: 'TY-3' }
        })
      },
      {
        patternKey: 'H_U_LOC3',
        baseId: 1551,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'up',
        turnaround: { targetKey: 'H_D_LOC3', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'atami', toId: 'tokyo', direction: 'up', type: 'local',
          startDepSec: tAt(35),
          trackOverrides: { atami: 'AT-3', tokyo: 'TY-1' }
        })
      },
      {
        patternKey: 'H_U_LOC4',
        baseId: 1571,
        nameTpl: '普通{ID}',
        type: 'local',
        direction: 'up',
        turnaround: { targetKey: 'H_D_LOC4', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'odawara', toId: 'tokyo', direction: 'up', type: 'local',
          startDepSec: tAt(50),
          trackOverrides: { odawara: 'OD-4', tokyo: 'TY-2' }
        })
      },
      {
        patternKey: 'H_U_EXP1',
        baseId: 3021,
        nameTpl: '踊り子{N}号',
        type: 'express',
        direction: 'up',
        turnaround: { targetKey: 'H_D_EXP1', cycleOffset: 3 },
        stops: buildCycleStops({
          fromId: 'shimoda', toId: 'tokyo', direction: 'up', type: 'express',
          startDepSec: tAt(15),
          dwellOverrides: { izu_kogen: 150, ito: 180 },
          trackOverrides: { shimoda: 'SM-1', atami: 'AT-3', tokyo: 'TY-3' }
        })
      },
      {
        patternKey: 'H_U_IZU1',
        baseId: 5611,
        nameTpl: '伊豆普通{ID}',
        type: 'local',
        direction: 'up',
        turnaround: { targetKey: 'H_D_IZU1', cycleOffset: 2 },
        connections: [{ targetKey: 'H_U_RAP1', cycleOffset: 2, stationId: 'atami' }],
        stops: buildCycleStops({
          fromId: 'shimoda', toId: 'atami', direction: 'up', type: 'local',
          startDepSec: tAt(12),
          dwellOverrides: { izu_kogen: 180, ito: 240, ajiro: 180 },
          trackOverrides: { shimoda: 'SM-2', atami: 'AT-1' }
        })
      },
      {
        patternKey: 'H_U_IZU2',
        baseId: 5631,
        nameTpl: '伊豆普通{ID}',
        type: 'local',
        direction: 'up',
        turnaround: { targetKey: 'H_D_IZU2', cycleOffset: 2 },
        stops: buildCycleStops({
          fromId: 'shimoda', toId: 'atami', direction: 'up', type: 'local',
          startDepSec: tAt(42),
          dwellOverrides: { izu_atagawa: 180, ito: 240, usami: 180 },
          trackOverrides: { shimoda: 'SM-3', atami: 'AT-4' }
        })
      }
    ]
  };

  TrainGame.CONFIG = {
    START_TIME: START_TIME,
    CYCLE_DURATION: 3600,
    currentDifficulty: 'normal',

    DIFFICULTIES: {
      easy: {
        id: 'easy',
        name: '初級',
        badge: '🟢 初級 (ゆったり)',
        desc: '毎時8本（普通6本・特急2本）。折り返しや単線交換に余裕があり、基本操作に最適です。'
      },
      normal: {
        id: 'normal',
        name: '中級',
        badge: '🟡 中級 (標準)',
        desc: '毎時12本（普通8本・快速2本・特急2本）。普通中心の実在に近いダイヤで待避と接続を捌きます。'
      },
      hard: {
        id: 'hard',
        name: '上級',
        badge: '🔴 上級 (リアル過密)',
        desc: '毎時16本（普通12本・快速2本・特急2本）。実ダイヤ級の超過密運行で待避・交換・折り返しが連鎖します。'
      }
    },

    TRAIN_TYPES: TRAIN_TYPES,
    STATIONS: STATIONS,
    DIFFICULTY_PATTERNS: DIFFICULTY_PATTERNS,

    get BASE_CYCLE_TRAINS() {
      const diff = this.currentDifficulty || 'normal';
      return this.DIFFICULTY_PATTERNS[diff] || this.DIFFICULTY_PATTERNS.normal;
    },

    setDifficulty(diff) {
      if (this.DIFFICULTIES[diff]) {
        this.currentDifficulty = diff;
        return true;
      }
      return false;
    },

    makeTrainId(pattern, cycleIndex) {
      const isDown = pattern.direction === 'down';
      const num = isDown ? (cycleIndex * 2 + 1) : (cycleIndex * 2 + 2);
      const trainIdNum = pattern.baseId + num * 2;
      return `${trainIdNum}M`;
    },

    generateCycleTrains(cycleIndex) {
      const offset = cycleIndex * this.CYCLE_DURATION;
      const baseTrains = this.BASE_CYCLE_TRAINS;

      return baseTrains.map((bTrain) => {
        const isDown = bTrain.direction === 'down';
        const num = isDown ? (cycleIndex * 2 + 1) : (cycleIndex * 2 + 2);
        const trainId = this.makeTrainId(bTrain, cycleIndex);

        const name = bTrain.nameTpl
          .replace('{N}', num)
          .replace('{ID}', trainId);

        const stops = bTrain.stops.map(s => ({
          ...s,
          arr: s.arr > 0 ? s.arr + offset : 0,
          dep: s.dep > 0 ? s.dep + offset : 0,
          origArr: s.arr > 0 ? s.arr + offset : 0,
          origDep: s.dep > 0 ? s.dep + offset : 0,
          pass: !!s.pass,
          origPass: !!s.origPass,
          cancelled: false
        }));

        // 折り返し先列車ID計算
        let turnaroundTrainId = null;
        if (bTrain.turnaround) {
          const targetPattern = baseTrains.find(p => p.patternKey === bTrain.turnaround.targetKey);
          if (targetPattern) {
            turnaroundTrainId = this.makeTrainId(targetPattern, cycleIndex + bTrain.turnaround.cycleOffset);
          }
        }

        // 接続先列車計算
        const connections = (bTrain.connections || []).map(conn => {
          const targetPattern = baseTrains.find(p => p.patternKey === conn.targetKey);
          if (!targetPattern) return null;
          return {
            targetTrainId: this.makeTrainId(targetPattern, cycleIndex + conn.cycleOffset),
            stationId: conn.stationId,
            minConnectTime: 30
          };
        }).filter(Boolean);

        return {
          id: trainId,
          patternKey: bTrain.patternKey,
          name: name,
          type: bTrain.type,
          direction: bTrain.direction,
          stops: stops,
          cycleIndex: cycleIndex,
          turnaroundTrainId: turnaroundTrainId,
          minTurnaroundTime: TRAIN_TYPES[bTrain.type].minTurnaroundTime,
          connections: connections
        };
      });
    },

    // 突発遅延トラブルイベント
    DELAY_EVENTS: [
      { type: 'crossing_alert', title: '踏切安全確認', minDelay: 120, maxDelay: 240 },
      { type: 'wind_slowdown', title: '強風に伴う徐行運転', minDelay: 90, maxDelay: 180 },
      { type: 'door_reopening', title: '乗降混雑・ドア点検', minDelay: 60, maxDelay: 150 },
      { type: 'passenger_medical', title: '急病人救護対応', minDelay: 150, maxDelay: 270 }
    ]
  };
})();

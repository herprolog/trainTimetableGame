/**
 * config.js - JR九州 鹿児島本線 博多〜八代
 * 2026-12-02（水）平日ダイヤを基準にした駅・線路・列車設定
 *
 * 時刻データ:
 * - 博多駅の鹿児島本線下り普通・快速・特急発車時刻表
 * - 熊本駅の鹿児島本線上下発車時刻表
 * - 八代駅の鹿児島本線上り発車時刻表
 * - 宇土・有佐始発の列車詳細時刻
 * - 列車詳細ページで全停車駅時刻を確認できた列車は実時刻を使用
 * - その他は発駅時刻・行先を公式時刻表から取得し、途中駅時刻を距離と標準所要時間から補間
 *   （補間時刻を実時刻として扱わないこと）
 */
window.TrainGame = window.TrainGame || {};
const TrainGame = window.TrainGame;

(function() {
  'use strict';

  const START_TIME = 3 * 3600;
  const CYCLE_DURATION = 24 * 3600;

  // 営業キロ（博多を0kmに換算）。駅順は博多→八代。
  // 小駅のホーム数は配線略図、主要駅はJR九州構内図・駅情報を照合。
  const STATION_ROWS = [
    ['hakata', '博多', 0.0, 8, true],
    ['takeshita', '竹下', 2.7, 2, false],
    ['sasabaru', '笹原', 5.1, 2, false],
    ['minami_fukuoka', '南福岡', 6.7, 5, true],
    ['kasuga', '春日', 7.9, 2, false],
    ['onojo', '大野城', 9.2, 2, false],
    ['mizuki', '水城', 10.6, 2, false],
    ['tofuro_minami', '都府楼南', 12.8, 2, false],
    ['futsukaichi', '二日市', 14.2, 2, true],
    ['tenpaizan', '天拝山', 16.1, 2, false],
    ['haruda', '原田', 19.7, 5, true],
    ['keyakidai', 'けやき台', 21.7, 2, false],
    ['kiyama', '基山', 23.2, 2, false],
    ['yayoigaoka', '弥生が丘', 25.3, 2, false],
    ['tashiro', '田代', 27.4, 2, false],
    ['tosu', '鳥栖', 28.6, 6, true],
    ['hizen_asahi', '肥前旭', 32.2, 2, false],
    ['kurume', '久留米', 35.7, 5, true],
    ['araki', '荒木', 40.6, 4, true],
    ['nishimuta', '西牟田', 44.4, 2, false],
    ['hainuzuka', '羽犬塚', 47.9, 3, true],
    ['chikugo_funagoya', '筑後船小屋', 51.5, 2, false],
    ['setaka', '瀬高', 54.0, 3, false],
    ['minami_setaka', '南瀬高', 57.0, 2, false],
    ['wataze', '渡瀬', 60.9, 2, false],
    ['yoshino', '吉野', 63.7, 2, false],
    ['ginsui', '銀水', 66.1, 2, false],
    ['omuta', '大牟田', 69.3, 3, true],
    ['arao', '荒尾', 73.4, 2, true],
    ['minami_arao', '南荒尾', 76.6, 2, false],
    ['nagasu', '長洲', 81.2, 2, false],
    ['ohnoshita', '大野下', 85.9, 2, false],
    ['tamana', '玉名', 90.4, 3, true],
    ['higo_ikura', '肥後伊倉', 94.6, 2, false],
    ['konoha', '木葉', 98.5, 3, false],
    ['tabaruzaka', '田原坂', 102.0, 2, false],
    ['ueki', '植木', 106.4, 2, true],
    ['nishisato', '西里', 110.6, 2, false],
    ['sojo_daigakumae', '崇城大学前', 113.5, 2, false],
    ['kami_kumamoto', '上熊本', 115.1, 2, true],
    ['kumamoto', '熊本', 118.4, 6, true],
    ['nishi_kumamoto', '西熊本', 121.6, 2, false],
    ['kawashiri', '川尻', 123.7, 2, false],
    ['tomiai', '富合', 127.1, 2, false],
    ['uto', '宇土', 129.3, 2, true],
    ['matsubase', '松橋', 134.1, 2, false],
    ['ogawa', '小川', 140.3, 2, false],
    ['arisa', '有佐', 145.3, 2, false],
    ['chitcho', '千丁', 149.4, 2, false],
    ['shin_yatsushiro', '新八代', 151.3, 2, true],
    ['yatsushiro', '八代', 154.1, 3, true]
  ];

  function makePlatforms(stationId, count) {
    const result = [];
    for (let n = 1; n <= count; n++) {
      let direction = 'both';
      if (count === 2) direction = n === 1 ? 'down' : 'up';
      else if (count === 3) {
        if (stationId === 'setaka' || stationId === 'konoha') direction = n === 1 ? 'down' : n === 2 ? 'branch' : 'up';
        else if (stationId === 'hainuzuka') direction = n === 1 ? 'down' : 'up';
        else direction = n === 1 ? 'down' : n === 3 ? 'up' : 'both';
      }
      else if (count === 4 && stationId === 'araki') direction = n <= 2 ? 'down' : 'up';
      else if (count === 5) {
        if (stationId === 'minami_fukuoka') direction = n <= 3 ? 'down' : 'up';
        else if (stationId === 'kurume') direction = n === 2 ? 'branch' : n <= 3 ? 'down' : 'up';
        else if (stationId === 'haruda') direction = n === 1 ? 'branch' : n <= 3 ? 'down' : 'up';
        else direction = n <= 2 ? 'down' : n >= 4 ? 'up' : 'both';
      }
      else if (count >= 6 && stationId === 'kumamoto') {
        direction = n === 1 || n === 3 ? 'down' : n === 4 || n === 6 ? 'up' : 'branch';
      }
      else if (count >= 6) direction = n <= Math.floor(count / 2) ? 'down' : 'up';
      const platformNumber = stationId === 'haruda' ? n - 1 : n;
      const unused = (stationId === 'setaka' || stationId === 'konoha') && platformNumber === 2;
      result.push({
        id: stationId.toUpperCase() + '-' + platformNumber,
        name: platformNumber + '番線',
        direction: direction,
        status: unused ? 'unused' : direction === 'branch' ? 'branch' : 'active'
      });
    }
    return result;
  }

  const STATIONS = STATION_ROWS.map(function(row) {
    return {
      id: row[0],
      name: row[1],
      shortName: row[1],
      distance: row[2],
      isMajor: row[4],
      trackType: 'double',
      mainTrackCount: 2,
      platformCount: row[3],
      canPass: row[3] > 2,
      platforms: makePlatforms(row[0], row[3])
    };
  });

  // 本線は博多〜八代を通して複線。駅構内・隣接区間の追加線は別管理。
  // 博多〜竹下は車両基地・留置線を含む複々線相当の線路群、
  // 南福岡〜春日は本線2線に加えて待避・構内線を持つ区間。
  const TRACK_SECTIONS = [
    { fromId: 'hakata', toId: 'kumamoto', mainTracks: 2, totalTracks: 2, upTracks: 1, downTracks: 1, label: '複線' }
  ];

  const TRAIN_TYPES = {
    local: {
      name: '普通',
      color: '#111827',
      badgeBg: 'rgba(17, 24, 39, 0.08)',
      speed: 55,
      stopDuration: 35,
      minTurnaroundTime: 120
    },
    rapid: {
      name: '快速・区間快速',
      color: '#1d4ed8',
      badgeBg: 'rgba(37, 99, 235, 0.12)',
      speed: 64,
      stopDuration: 35,
      passSpeed: 78,
      minTurnaroundTime: 180
    },
    express: {
      name: '特急',
      color: '#b91c1c',
      badgeBg: 'rgba(220, 38, 38, 0.12)',
      speed: 85,
      stopDuration: 45,
      passSpeed: 100,
      minTurnaroundTime: 300
    }
  };

  const RAPID_PASS_DOWN = new Set([
    'kasuga', 'mizuki', 'tofuro_minami', 'tenpaizan', 'keyakidai',
    'yayoigaoka', 'tashiro', 'hizen_asahi', 'nishimuta',
    'minami_setaka', 'wataze', 'yoshino', 'ginsui'
  ]);
  const RAPID_PASS_UP = new Set([
    'ginsui', 'yoshino', 'wataze', 'minami_setaka',
    'nishimuta', 'hizen_asahi'
  ]);
  const RAPID_PASS_UP_NORTH = new Set([
    'nishimuta', 'hizen_asahi', 'tashiro', 'yayoigaoka',
    'keyakidai', 'tenpaizan', 'tofuro_minami', 'mizuki', 'kasuga'
  ]);

  function parseClock(value) {
    const parts = value.split(':');
    let seconds = Number(parts[0]) * 3600 + Number(parts[1]) * 60;
    if (seconds < START_TIME) seconds += CYCLE_DURATION;
    return seconds;
  }

  function getDefaultTrackForStation(station, direction, isWaitTrack) {
    const platforms = station.platforms || [];
    if (platforms.length <= 1) return platforms[0] ? platforms[0].id : null;
    const matching = platforms.filter(function(p) {
      return p.direction === direction || p.direction === 'both';
    });
    const candidates = matching.length ? matching : platforms;
    if (isWaitTrack) {
      const middle = candidates.find(function(p) {
        return p.name.indexOf('中線') >= 0 || p.name.indexOf('待避') >= 0;
      });
      if (middle) return middle.id;
    }
    return candidates[0].id;
  }

  function makeStop(station, arr, dep, direction, pass, estimated, trackOverride) {
    const dwell = arr > 0 && dep > arr ? dep - arr : 0;
    return {
      stationId: station.id,
      arr: arr,
      dep: dep,
      trackId: trackOverride || getDefaultTrackForStation(station, direction, dwell >= 150),
      pass: !!pass,
      origPass: !!pass,
      cancelled: false,
      estimated: !!estimated
    };
  }

  function buildEstimatedStops(fromId, toId, direction, type, departureTime) {
    const startIndex = STATIONS.findIndex(function(s) { return s.id === fromId; });
    const endIndex = STATIONS.findIndex(function(s) { return s.id === toId; });
    if (startIndex < 0 || endIndex < 0) return [];
    const step = startIndex <= endIndex ? 1 : -1;
    let passSet = new Set();
    if (type === 'rapid') {
      if (direction === 'down') passSet = RAPID_PASS_DOWN;
      else if (fromId === 'kumamoto') passSet = RAPID_PASS_UP_NORTH;
      else passSet = RAPID_PASS_UP;
    } else if (type === 'express' && direction === 'down') {
      // 特急は鳥栖・久留米などの主要駅のみ停車する想定。
      const endIndexForExpress = STATIONS.findIndex(function(s) { return s.id === toId; });
      const expressStops = new Set(['futsukaichi', 'tosu']);
      if (toId === 'kurume') expressStops.add('kurume');
      passSet = new Set(STATIONS.slice(1, endIndexForExpress).map(function(s) {
        return s.id;
      }).filter(function(id) {
        return !expressStops.has(id);
      }));
    }
    let currentTime = parseClock(departureTime);
    const stops = [];

    for (let index = startIndex; ; index += step) {
      const station = STATIONS[index];
      const first = index === startIndex;
      const last = index === endIndex;
      const pass = !first && !last && passSet.has(station.id);
      if (first) {
        stops.push(makeStop(station, 0, currentTime, direction, false, false));
      } else {
        const previous = STATIONS[index - step];
        const distance = Math.abs(station.distance - previous.distance);
        const speed = type === 'express' ? 85 : type === 'rapid' ? 64 : 55;
        let travel = Math.max(60, Math.round((distance / speed * 3600) / 30) * 30);
        if (!stops[stops.length - 1].pass) travel += 10;
        if (!pass) travel += 10;
        const arrival = currentTime + travel;
        const departure = last ? 0 : pass ? arrival : arrival + (station.isMajor ? 60 : 35);
        stops.push(makeStop(station, arrival, departure, direction, pass, true));
        currentTime = departure || arrival;
      }
      if (last) break;
    }
    return stops;
  }

  const SOUTH_LOCAL_STATIONS = [
    'yatsushiro', 'shin_yatsushiro', 'chitcho', 'arisa', 'ogawa',
    'matsubase', 'uto', 'tomiai', 'kawashiri', 'nishi_kumamoto', 'kumamoto'
  ];

  // JR九州列車詳細ページから確認できた、八代→熊本の全停車駅時刻。
  // 書式: 列車番号|発駅時刻,各駅の着-発（同時刻は着発同じ）,終着駅到着
  const EXACT_SOUTH_LOCAL = [
    '6320M|05:07,05:11,05:13-05:14,05:17-05:18,05:22,05:27-05:28,05:32-05:33,05:36,05:39-05:40,05:42,05:46',
    '6322M|05:56,06:00,06:02-06:03,06:06-06:07,06:11,06:16-06:17,06:21-06:22,06:25,06:29,06:31-06:32,06:36',
    '6324M|06:13,06:16-06:17,06:19,06:23,06:27-06:28,06:33,06:38,06:41-06:42,06:45,06:47-06:48,06:52',
    '6326M|06:37,06:41,06:43-06:44,06:47-06:48,06:52,06:57-06:58,07:02-07:03,07:06-07:07,07:10,07:13,07:18',
    '6328M|06:57,07:01,07:03-07:04,07:07-07:08,07:12,07:17-07:18,07:23,07:26-07:27,07:30-07:31,07:33-07:34,07:38',
    '6332M|08:24,08:28,08:30-08:31,08:34-08:35,08:39,08:44-08:45,08:49-08:50,08:53,08:56-08:57,08:59,09:04',
    '6334M|11:27,11:31,11:33-11:34,11:37-11:38,11:42,11:47-11:48,11:52-11:53,11:56,11:59-12:00,12:02,12:07',
    '6336M|14:42,14:45-14:46,14:48,14:52,14:57,15:02-15:03,15:08,15:11-15:12,15:15,15:17-15:18,15:22',
    '6340M|17:14,17:18-17:19,17:21,17:25,17:29-17:30,17:34-17:35,17:39-17:40,17:43,17:47,17:50,17:55',
    '6342M|17:33,17:37,17:39-17:40,17:43-17:44,17:48,17:53-17:54,17:58-17:59,18:02-18:03,18:06,18:09,18:13',
    '6344M|18:14,18:18,18:20-18:21,18:24-18:25,18:29,18:34-18:35,18:39-18:40,18:43,18:46-18:47,18:49,18:53',
    '6346M|18:32,18:36,18:38-18:39,18:42-18:43,18:47,18:52,18:57,19:01,19:04-19:05,19:07-19:08,19:12',
    '6348M|18:53,18:57,18:59-19:00,19:03-19:04,19:08,19:13-19:14,19:18-19:19,19:22,19:25-19:26,19:28,19:32',
    '6350M|19:10,19:14,19:16-19:17,19:20-19:21,19:25,19:30-19:31,19:35-19:36,19:39,19:42-19:43,19:45,19:49',
    '6352M|19:47,19:51,19:53-19:54,19:57-19:58,20:02,20:07-20:08,20:12-20:13,20:16,20:19-20:20,20:22,20:27',
    '6354M|20:13,20:17-20:18,20:20,20:24,20:29,20:34-20:35,20:39-20:40,20:43-20:44,20:47,20:50,20:55',
    '6356M|20:39,20:43,20:45-20:46,20:49-20:50,20:54,20:59,21:04,21:07-21:08,21:11,21:13-21:14,21:18'
  ];

  function buildExactSouthLocal(record) {
    const split = record.split('|');
    const trainNumber = split[0];
    const timeRows = split[1].split(',');
    const stops = [];
    timeRows.forEach(function(value, index) {
      const parts = value.split('-');
      const station = STATIONS.find(function(s) { return s.id === SOUTH_LOCAL_STATIONS[index]; });
      const arrival = index === 0 ? 0 : parseClock(parts[0]);
      const departure = index === timeRows.length - 1 ? 0 : parseClock(parts.length > 1 ? parts[1] : parts[0]);
      stops.push(makeStop(station, arrival, departure, 'up', false, false));
    });
    return { trainNumber: trainNumber, stops: stops };
  }

  const EXACT_BY_ORIGIN_TIME = {};
  EXACT_SOUTH_LOCAL.forEach(function(record) {
    const firstTime = record.split('|')[1].split(',')[0];
    EXACT_BY_ORIGIN_TIME['yatsushiro|' + firstTime] = buildExactSouthLocal(record);
  });

  // 列車詳細時刻を取得できた快速・区間快速の全停車駅。
  // 通過駅は前後の実停車時刻・営業キロから通過時刻を補間し、通過扱いにする。
  function buildExactRoute(fromId, toId, direction, rows) {
    const startIndex = STATIONS.findIndex(function(s) { return s.id === fromId; });
    const endIndex = STATIONS.findIndex(function(s) { return s.id === toId; });
    const step = startIndex <= endIndex ? 1 : -1;
    const route = [];
    for (let i = startIndex; ; i += step) {
      route.push(STATIONS[i]);
      if (i === endIndex) break;
    }
    const rowMap = {};
    rows.forEach(function(row) { rowMap[row[0]] = row; });
    const exactIndex = [];
    route.forEach(function(station, index) {
      const row = rowMap[station.id];
      if (row && (row[1] || row[2])) exactIndex.push(index);
    });

    return route.map(function(station, index) {
      const row = rowMap[station.id];
      const first = index === 0;
      const last = index === route.length - 1;
      if (first) {
        return makeStop(station, 0, parseClock(row[2]), direction, false, false);
      }
      if (last) {
        return makeStop(station, parseClock(row[1]), 0, direction, false, false);
      }
      if (row && row[1]) {
        return makeStop(
          station,
          parseClock(row[1]),
          parseClock(row[2] || row[1]),
          direction,
          false,
          false
        );
      }

      let previousIndex = exactIndex.filter(function(i) { return i < index; }).pop();
      let nextIndex = exactIndex.find(function(i) { return i > index; });
      const previousStation = route[previousIndex];
      const nextStation = route[nextIndex];
      const previousRow = rowMap[previousStation.id];
      const nextRow = rowMap[nextStation.id];
      const previousTime = parseClock(previousRow[2] || previousRow[1]);
      const nextTime = parseClock(nextRow[1] || nextRow[2]);
      const ratio = Math.abs(station.distance - previousStation.distance) /
        Math.abs(nextStation.distance - previousStation.distance);
      const passTime = previousTime + (nextTime - previousTime) * ratio;
      return makeStop(station, passTime, passTime, direction, true, true);
    });
  }

  EXACT_BY_ORIGIN_TIME['hakata|06:20'] = {
    trainNumber: '1321M',
    stops: buildExactRoute('hakata', 'arao', 'down', [
      ['hakata', null, '06:20'],
      ['takeshita', '06:24', '06:25'],
      ['sasabaru', '06:28', '06:28'],
      ['minami_fukuoka', '06:30', '06:31'],
      ['kasuga', null, null, true],
      ['onojo', '06:34', '06:35'],
      ['mizuki', null, null, true],
      ['tofuro_minami', null, null, true],
      ['futsukaichi', '06:39', '06:40'],
      ['tenpaizan', null, null, true],
      ['haruda', '06:45', '06:49'],
      ['keyakidai', null, null, true],
      ['kiyama', '06:53', '06:53'],
      ['yayoigaoka', null, null, true],
      ['tashiro', null, null, true],
      ['tosu', '06:58', '07:02'],
      ['hizen_asahi', null, null, true],
      ['kurume', '07:08', '07:09'],
      ['araki', '07:13', '07:13'],
      ['nishimuta', null, null, true],
      ['hainuzuka', '07:19', '07:20'],
      ['chikugo_funagoya', '07:23', '07:24'],
      ['setaka', '07:27', '07:27'],
      ['minami_setaka', null, null, true],
      ['wataze', null, null, true],
      ['yoshino', null, null, true],
      ['ginsui', null, null, true],
      ['omuta', '07:38', '07:39'],
      ['arao', '07:43', null]
    ])
  };

  EXACT_BY_ORIGIN_TIME['yatsushiro|08:02'] = {
    trainNumber: '4320M',
    stops: buildExactRoute('yatsushiro', 'tosu', 'up', [
      ['yatsushiro', null, '08:02'],
      ['shin_yatsushiro', '08:05', '08:06'],
      ['chitcho', '08:08', '08:08'],
      ['arisa', '08:12', '08:12'],
      ['ogawa', '08:17', '08:17'],
      ['matsubase', '08:22', '08:22'],
      ['uto', '08:27', '08:27'],
      ['tomiai', '08:31', '08:31'],
      ['kawashiri', '08:34', '08:35'],
      ['nishi_kumamoto', '08:37', '08:38'],
      ['kumamoto', '08:42', '08:45'],
      ['kami_kumamoto', '08:49', '08:49'],
      ['sojo_daigakumae', '08:51', '08:52'],
      ['nishisato', '08:55', '08:55'],
      ['ueki', '08:59', '08:59'],
      ['tabaruzaka', '09:03', '09:04'],
      ['konoha', '09:07', '09:08'],
      ['higo_ikura', '09:11', '09:12'],
      ['tamana', '09:15', '09:15'],
      ['ohnoshita', '09:19', '09:19'],
      ['nagasu', '09:23', '09:24'],
      ['minami_arao', '09:27', '09:28'],
      ['arao', '09:31', '09:32'],
      ['omuta', '09:36', '09:37'],
      ['ginsui', null, null, true],
      ['yoshino', null, null, true],
      ['wataze', null, null, true],
      ['minami_setaka', null, null, true],
      ['setaka', '09:47', '09:48'],
      ['chikugo_funagoya', '09:50', '09:51'],
      ['hainuzuka', '09:54', '09:55'],
      ['nishimuta', null, null, true],
      ['araki', '10:00', '10:01'],
      ['kurume', '10:05', '10:06'],
      ['hizen_asahi', null, null, true],
      ['tosu', '10:12', null]
    ])
  };

  EXACT_BY_ORIGIN_TIME['yatsushiro|21:09'] = {
    trainNumber: '5364M',
    stops: buildExactRoute('yatsushiro', 'tosu', 'up', [
      ['yatsushiro', null, '21:09'],
      ['shin_yatsushiro', '21:13', '21:13'],
      ['chitcho', '21:15', '21:16'],
      ['arisa', '21:19', '21:20'],
      ['ogawa', '21:24', '21:24'],
      ['matsubase', '21:29', '21:29'],
      ['uto', '21:34', '21:34'],
      ['tomiai', '21:37', '21:38'],
      ['kawashiri', '21:41', '21:41'],
      ['nishi_kumamoto', '21:43', '21:44'],
      ['kumamoto', '21:49', '21:51'],
      ['kami_kumamoto', '21:55', '21:55'],
      ['sojo_daigakumae', '21:57', '21:58'],
      ['nishisato', '22:01', '22:01'],
      ['ueki', '22:05', '22:05'],
      ['tabaruzaka', '22:09', '22:10'],
      ['konoha', '22:13', '22:14'],
      ['higo_ikura', '22:17', '22:18'],
      ['tamana', '22:21', '22:21'],
      ['ohnoshita', '22:25', '22:25'],
      ['nagasu', '22:29', '22:30'],
      ['minami_arao', '22:33', '22:34'],
      ['arao', '22:37', '22:37'],
      ['omuta', '22:42', '22:42'],
      ['ginsui', '22:46', '22:46'],
      ['yoshino', '22:49', '22:49'],
      ['wataze', '22:52', '22:53'],
      ['minami_setaka', '22:56', '22:56'],
      ['setaka', '22:59', '23:00'],
      ['chikugo_funagoya', '23:02', '23:03'],
      ['hainuzuka', '23:06', '23:07'],
      ['nishimuta', '23:11', '23:11'],
      ['araki', '23:14', '23:15'],
      ['kurume', '23:19', '23:20'],
      ['hizen_asahi', '23:23', '23:24'],
      ['tosu', '23:31', null]
    ])
  };

  // 博多駅・鹿児島本線下り（普通・快速）。行先が鳥栖で分岐する列車は鳥栖までを収録。
  const HAKATA_DEPARTURES = [
    ['05:13','omuta','local'],['05:52','tosu','local'],['06:20','arao','rapid'],['06:35','tosu','local'],
    ['06:56','omuta','local'],['07:05','arao','local'],['07:20','futsukaichi','local'],['07:25','minami_fukuoka','local'],
    ['07:33','tosu','local'],['07:41','futsukaichi','local'],['07:46','minami_fukuoka','rapid'],['07:52','hainuzuka','rapid'],
    ['07:59','kurume','local'],['08:03','minami_fukuoka','local'],['08:09','futsukaichi','local'],['08:19','minami_fukuoka','rapid'],
    ['08:24','kurume','local'],['08:27','minami_fukuoka','local'],['08:34','minami_fukuoka','local'],['08:42','tosu','rapid'],
    ['08:49','futsukaichi','local'],['08:57','tosu','local'],['09:03','minami_fukuoka','rapid'],['09:13','futsukaichi','local'],
    ['09:24','tosu','rapid'],['09:28','minami_fukuoka','local'],['09:36','tosu','local'],['09:54','kurume','local'],
    ['10:08','futsukaichi','local'],['10:18','minami_fukuoka','local'],['10:26','hainuzuka','rapid'],['10:36','araki','local'],
    ['10:56','hainuzuka','rapid'],['11:06','futsukaichi','local'],['11:26','tosu','rapid'],['11:33','futsukaichi','local'],
    ['11:47','kurume','local'],['12:02','hainuzuka','rapid'],['12:09','futsukaichi','local'],['12:26','tosu','rapid'],
    ['12:43','futsukaichi','local'],['12:59','hainuzuka','rapid'],['13:01','kurume','local'],['13:13','futsukaichi','local'],
    ['13:26','tosu','rapid'],['13:43','futsukaichi','local'],['13:59','hainuzuka','rapid'],['14:01','kurume','local'],
    ['14:13','futsukaichi','local'],['14:26','tosu','rapid'],['14:41','futsukaichi','local'],['14:59','hainuzuka','rapid'],
    ['15:01','kurume','local'],['15:13','futsukaichi','local'],['15:26','tosu','rapid'],['15:37','tosu','local'],
    ['15:49','hainuzuka','rapid'],['15:58','tosu','local'],['16:02','futsukaichi','rapid'],['16:10','kurume','local'],
    ['16:25','kurume','rapid'],['16:38','futsukaichi','local'],['16:45','tosu','rapid'],['16:55','tosu','local'],
    ['17:04','hainuzuka','rapid'],['17:12','araki','local'],['17:20','hainuzuka','rapid'],['17:26','tosu','local'],
    ['17:36','minami_fukuoka','local'],['17:39','futsukaichi','local'],['17:45','omuta','local'],['17:54','tosu','local'],
    ['18:04','kurume','rapid'],['18:14','tosu','local'],['18:23','omuta','rapid'],['18:33','tosu','local'],
    ['18:42','hainuzuka','rapid'],['18:54','araki','local'],['19:07','kurume','rapid'],['19:15','tosu','local'],
    ['19:26','arao','rapid'],['19:29','tosu','local'],['19:42','kurume','rapid'],['19:54','kurume','local'],
    ['20:06','arao','rapid'],['20:12','tosu','local'],['20:22','hainuzuka','rapid'],['20:35','futsukaichi','local'],
    ['20:43','araki','rapid'],['20:47','tosu','local'],['21:05','tosu','local'],['21:14','araki','rapid'],
    ['21:28','futsukaichi','local'],['21:44','hainuzuka','local'],['21:49','tosu','rapid'],['22:00','tosu','local'],
    ['22:20','kurume','local'],['22:45','futsukaichi','local'],['22:54','arao','rapid'],['23:16','kurume','local'],
    ['23:46','kurume','local'],['00:16','minami_fukuoka','local']
  ];


  // 博多駅・鹿児島本線下り特急。鳥栖で長崎本線へ分岐する列車は鳥栖まで、
  // 久大本線へ分岐する「ゆふ」「ゆふいんの森」は久留米までを収録。
  const HAKATA_EXPRESS_DEPARTURES = [
    ['06:00','tosu','express','リレーかもめ1号'],['06:32','tosu','express','リレーかもめ3号'],
    ['07:16','tosu','express','リレーかもめ5号'],['07:28','tosu','express','みどり7号'],
    ['07:43','kurume','express','ゆふ1号'],['07:55','tosu','express','かささぎ101号'],
    ['08:12','tosu','express','リレーかもめ9号'],['08:39','tosu','express','みどり11号'],
    ['08:39','tosu','express','ハウステンボス11号'],['08:54','tosu','express','リレーかもめ13号'],
    ['09:10','tosu','express','みどり101号'],['09:17','kurume','express','ゆふいんの森1号'],
    ['09:32','tosu','express','みどり15号'],['09:32','tosu','express','ハウステンボス15号'],
    ['10:03','tosu','express','リレーかもめ17号'],['10:11','kurume','express','ゆふ73号'],
    ['10:31','tosu','express','みどり19号'],['10:31','tosu','express','ハウステンボス19号'],
    ['10:53','tosu','express','リレーかもめ21号'],['11:37','tosu','express','みどり23号'],
    ['11:53','tosu','express','リレーかもめ25号'],['12:14','kurume','express','ゆふ3号'],
    ['12:37','tosu','express','みどり27号'],['12:37','tosu','express','ハウステンボス27号'],
    ['12:54','tosu','express','リレーかもめ29号'],['13:16','tosu','express','かささぎ103号'],
    ['13:37','tosu','express','みどり31号'],['13:37','tosu','express','ハウステンボス31号'],
    ['13:54','tosu','express','リレーかもめ33号'],['14:33','tosu','express','みどり35号'],
    ['14:38','kurume','express','ゆふいんの森5号'],['14:54','tosu','express','リレーかもめ37号'],
    ['15:33','tosu','express','みどり39号'],['15:55','tosu','express','リレーかもめ41号'],
    ['16:16','tosu','express','リレーかもめ43号'],['16:34','tosu','express','みどり45号'],
    ['17:00','tosu','express','リレーかもめ47号'],['17:16','tosu','express','かささぎ105号'],
    ['17:32','tosu','express','みどり49号'],['18:00','tosu','express','リレーかもめ51号'],
    ['18:11','tosu','express','みどり53号'],['18:30','kurume','express','ゆふ5号'],
    ['18:38','tosu','express','かささぎ107号'],['19:00','tosu','express','リレーかもめ55号'],
    ['19:12','tosu','express','みどり57号'],['19:35','tosu','express','かささぎ109号'],
    ['20:00','tosu','express','リレーかもめ59号'],['20:32','tosu','express','みどり61号'],
    ['21:02','tosu','express','リレーかもめ63号'],['21:32','tosu','express','みどり65号'],
    ['22:11','tosu','express','リレーかもめ67号'],['22:35','tosu','express','みどり69号'],
    ['23:23','tosu','express','かささぎ201号']
  ];

  // 八代駅・鹿児島本線上り。肥薩おれんじ鉄道からの直通列車は八代〜新八代の区間のみ収録。
  const YATSUSHIRO_DEPARTURES = [
    ['05:07','kumamoto','local'],['05:56','kumamoto','local'],['06:13','kumamoto','local'],['06:37','kumamoto','local'],
    ['06:44','tosu','local'],['06:57','kumamoto','local'],['07:12','nagasu','local'],['07:27','omuta','local'],
    ['08:02','tosu','rapid'],['08:12','shin_yatsushiro','local'],['08:24','kumamoto','local'],['08:46','tamana','local'],
    ['09:09','tosu','local'],['09:31','ginsui','local'],['09:39','shin_yatsushiro','local'],['09:58','ginsui','local'],
    ['10:23','tamana','local'],['10:56','ginsui','local'],['11:27','kumamoto','local'],['12:04','ginsui','local'],
    ['12:35','tamana','local'],['13:03','ginsui','local'],['13:28','tamana','local'],['13:58','tosu','local'],
    ['14:42','kumamoto','local'],['15:11','kumamoto','local'],['15:37','ginsui','local'],['16:04','ueki','local'],
    ['16:10','shin_yatsushiro','local'],['16:24','ginsui','local'],['16:48','ginsui','local'],['17:06','shin_yatsushiro','local'],
    ['17:14','kumamoto','local'],['17:33','kumamoto','local'],['17:55','ginsui','local'],['18:14','kumamoto','local'],
    ['18:32','kumamoto','local'],['18:53','kumamoto','local'],['19:02','shin_yatsushiro','local'],['19:10','kumamoto','local'],
    ['19:26','ginsui','local'],['19:47','kumamoto','local'],['20:13','kumamoto','local'],['20:39','kumamoto','local'],
    ['21:09','tosu','local'],['21:14','shin_yatsushiro','local'],['21:51','omuta','local'],['22:25','kumamoto','local'],
    ['22:54','omuta','local']
  ];

  // 熊本駅・鹿児島本線下り（八代方面）。三角線直通は宇土までを収録。
  const KUMAMOTO_DOWN_DEPARTURES = [
    ['05:59','yatsushiro','local'],['06:17','uto','local'],['06:30','yatsushiro','local'],
    ['06:44','yatsushiro','local'],['07:12','yatsushiro','local'],['07:19','uto','local'],
    ['07:27','arisa','local'],['07:42','yatsushiro','local'],['08:01','yatsushiro','local'],
    ['08:04','uto','local'],['08:27','yatsushiro','local'],['08:48','yatsushiro','local'],
    ['08:58','uto','local'],['09:06','yatsushiro','local'],['09:39','yatsushiro','local'],
    ['09:55','uto','local'],['10:14','yatsushiro','local'],['10:41','yatsushiro','local'],
    ['11:09','yatsushiro','local'],['11:30','uto','local'],['11:40','yatsushiro','local'],
    ['12:14','yatsushiro','local'],['12:33','yatsushiro','local'],['12:39','uto','local'],
    ['12:56','yatsushiro','local'],['13:29','yatsushiro','local'],['13:38','uto','local'],
    ['13:59','yatsushiro','local'],['14:27','yatsushiro','local'],['14:54','yatsushiro','local'],
    ['15:05','uto','local'],['15:33','yatsushiro','local'],['15:57','yatsushiro','local'],
    ['16:06','uto','local'],['16:22','yatsushiro','local'],['16:47','yatsushiro','local'],
    ['17:06','uto','local'],['17:11','yatsushiro','local'],['17:31','yatsushiro','local'],
    ['17:50','yatsushiro','local'],['18:10','yatsushiro','local'],['18:23','yatsushiro','local'],
    ['18:26','uto','local'],['18:44','yatsushiro','local'],['19:04','yatsushiro','local'],
    ['19:22','yatsushiro','local'],['19:25','uto','local'],['19:43','yatsushiro','local'],
    ['19:57','yatsushiro','local'],['20:21','yatsushiro','local'],['20:29','uto','local'],
    ['20:46','yatsushiro','local'],['21:22','yatsushiro','local'],['21:31','uto','local'],
    ['22:00','yatsushiro','local'],['22:32','yatsushiro','local'],['22:56','uto','local'],
    ['23:16','yatsushiro','local'],['23:42','yatsushiro','local']
  ];

  // 熊本駅始発・途中始発の上り列車。八代発列車との重複が確認できた便は除外。
  const KUMAMOTO_UP_DEPARTURES = [
    ['05:27','omuta','local','320M'],['05:54','omuta','local','324M'],
    ['06:54','ginsui','local','326M'],['07:49','ueki','local','328M'],
    ['08:30','tosu','local','332M'],['09:10','omuta','local','334M'],['12:14','tamana','local','342M'],
    ['15:23','tosu','local','356M'],['15:58','hakata','rapid'],['19:04','ginsui','local'],
    ['19:26','ginsui','local'],['20:43','tosu','local'],['21:23','tamana','local'],
    ['21:51','hakata','local']
  ];


  EXACT_BY_ORIGIN_TIME['kumamoto|05:27'] = {
    trainNumber: '320M',
    stops: buildExactRoute('kumamoto', 'omuta', 'up', [
      ['kumamoto', null, '05:27'],['kami_kumamoto','05:30','05:31'],
      ['sojo_daigakumae','05:33','05:33'],['nishisato','05:36','05:37'],
      ['ueki','05:40','05:41'],['tabaruzaka','05:45','05:45'],
      ['konoha','05:49','05:49'],['higo_ikura','05:53','05:53'],
      ['tamana','05:56','05:57'],['ohnoshita','06:00','06:01'],
      ['nagasu','06:05','06:05'],['minami_arao','06:09','06:09'],
      ['arao','06:12','06:13'],['omuta','06:17',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['kumamoto|05:54'] = {
    trainNumber: '324M',
    stops: buildExactRoute('kumamoto', 'omuta', 'up', [
      ['kumamoto', null, '05:54'],['kami_kumamoto','05:58','05:59'],
      ['sojo_daigakumae','06:01','06:01'],['nishisato','06:04','06:05'],
      ['ueki','06:09','06:09'],['tabaruzaka','06:13','06:14'],
      ['konoha','06:17','06:17'],['higo_ikura','06:21','06:21'],
      ['tamana','06:25','06:25'],['ohnoshita','06:29','06:29'],
      ['nagasu','06:33','06:34'],['minami_arao','06:37','06:38'],
      ['arao','06:41','06:42'],['omuta','06:46',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['kumamoto|06:54'] = {
    trainNumber: '326M',
    stops: buildExactRoute('kumamoto', 'ginsui', 'up', [
      ['kumamoto', null, '06:54'],['kami_kumamoto','06:57','06:58'],
      ['sojo_daigakumae','07:00','07:00'],['nishisato','07:03','07:04'],
      ['ueki','07:08','07:08'],['tabaruzaka','07:12','07:13'],
      ['konoha','07:16','07:16'],['higo_ikura','07:20','07:20'],
      ['tamana','07:24','07:24'],['ohnoshita','07:28','07:28'],
      ['nagasu','07:32','07:32'],['minami_arao','07:36','07:37'],
      ['arao','07:40','07:40'],['omuta','07:44','07:45'],
      ['ginsui','07:48',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['uto|06:04'] = {
    trainNumber: '5320M',
    stops: buildExactRoute('uto', 'omuta', 'up', [
      ['uto',null,'06:04'],['tomiai','06:07','06:08'],
      ['kawashiri','06:11','06:11'],['nishi_kumamoto','06:13','06:14'],
      ['kumamoto','06:18','06:24'],['kami_kumamoto','06:27','06:28'],
      ['sojo_daigakumae','06:30','06:30'],['nishisato','06:33','06:34'],
      ['ueki','06:37','06:38'],['tabaruzaka','06:42','06:42'],
      ['konoha','06:46','06:46'],['higo_ikura','06:50','06:50'],
      ['tamana','06:53','06:54'],['ohnoshita','06:58','06:58'],
      ['nagasu','07:02','07:03'],['minami_arao','07:06','07:07'],
      ['arao','07:10','07:10'],['omuta','07:15',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['arisa|06:37'] = {
    trainNumber: '5322M',
    stops: buildExactRoute('arisa', 'nagasu', 'up', [
      ['arisa',null,'06:37'],['ogawa','06:41','06:42'],
      ['matsubase','06:47','06:47'],['uto','06:52','06:52'],
      ['tomiai','06:56','06:56'],['kawashiri','06:59','07:00'],
      ['nishi_kumamoto','07:02','07:02'],['kumamoto','07:07','07:11'],
      ['kami_kumamoto','07:14','07:15'],['sojo_daigakumae','07:17','07:17'],
      ['nishisato','07:20','07:21'],['ueki','07:25','07:25'],
      ['tabaruzaka','07:29','07:30'],['konoha','07:33','07:33'],
      ['higo_ikura','07:37','07:37'],['tamana','07:41','07:41'],
      ['ohnoshita','07:45','07:45'],['nagasu','07:49',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['kumamoto|07:49'] = {
    trainNumber: '328M',
    stops: buildExactRoute('kumamoto', 'ueki', 'up', [
      ['kumamoto',null,'07:49'],['kami_kumamoto','07:53','07:53'],
      ['sojo_daigakumae','07:56','07:56'],['nishisato','07:59','08:00'],
      ['ueki','08:04',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['kumamoto|08:30'] = {
    trainNumber: '332M',
    stops: buildExactRoute('kumamoto', 'tosu', 'up', [
      ['kumamoto',null,'08:30'],['kami_kumamoto','08:33','08:34'],
      ['sojo_daigakumae','08:36','08:36'],['nishisato','08:39','08:40'],
      ['ueki','08:43','08:44'],['tabaruzaka','08:48','08:48'],
      ['konoha','08:52','08:52'],['higo_ikura','08:56','08:56'],
      ['tamana','08:59','09:00'],['ohnoshita','09:03','09:04'],
      ['nagasu','09:08','09:08'],['minami_arao','09:12','09:12'],
      ['arao','09:15','09:16'],['omuta','09:20','09:20'],
      ['ginsui','09:23','09:24'],['yoshino','09:26','09:27'],
      ['wataze','09:30','09:30'],['minami_setaka','09:33','09:34'],
      ['setaka','09:37','09:37'],['chikugo_funagoya','09:40','09:40'],
      ['hainuzuka','09:44','09:45'],['nishimuta','09:49','09:50'],
      ['araki','09:53','09:53'],['kurume','09:58','09:59'],
      ['hizen_asahi','10:02','10:03'],['tosu','10:07',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['kumamoto|09:10'] = {
    trainNumber: '334M',
    stops: buildExactRoute('kumamoto', 'omuta', 'up', [
      ['kumamoto',null,'09:10'],['kami_kumamoto','09:13','09:14'],
      ['sojo_daigakumae','09:16','09:17'],['nishisato','09:20','09:20'],
      ['ueki','09:24','09:24'],['tabaruzaka','09:28','09:29'],
      ['konoha','09:32','09:33'],['higo_ikura','09:36','09:37'],
      ['tamana','09:40','09:40'],['ohnoshita','09:44','09:44'],
      ['nagasu','09:48','09:49'],['minami_arao','09:52','09:53'],
      ['arao','09:56','09:56'],['omuta','10:01',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['kumamoto|12:14'] = {
    trainNumber: '342M',
    stops: buildExactRoute('kumamoto', 'tamana', 'up', [
      ['kumamoto',null,'12:14'],['kami_kumamoto','12:18','12:18'],
      ['sojo_daigakumae','12:20','12:21'],['nishisato','12:24','12:24'],
      ['ueki','12:28','12:29'],['tabaruzaka','12:33','12:34'],
      ['konoha','12:37','12:38'],['higo_ikura','12:41','12:42'],
      ['tamana','12:45',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['kumamoto|15:23'] = {
    trainNumber: '356M',
    stops: buildExactRoute('kumamoto', 'tosu', 'up', [
      ['kumamoto',null,'15:23'],['kami_kumamoto','15:27','15:27'],
      ['sojo_daigakumae','15:29','15:30'],['nishisato','15:33','15:33'],
      ['ueki','15:37','15:37'],['tabaruzaka','15:41','15:42'],
      ['konoha','15:45','15:46'],['higo_ikura','15:49','15:50'],
      ['tamana','15:53','15:53'],['ohnoshita','15:57','15:57'],
      ['nagasu','16:01','16:02'],['minami_arao','16:05','16:06'],
      ['arao','16:09','16:09'],['omuta','16:13','16:14'],
      ['ginsui','16:17','16:18'],['yoshino','16:20','16:21'],
      ['wataze','16:23','16:24'],['minami_setaka','16:27','16:28'],
      ['setaka','16:30','16:31'],['chikugo_funagoya','16:33','16:34'],
      ['hainuzuka','16:37','16:38'],['nishimuta','16:41','16:42'],
      ['araki','16:45','16:45'],['kurume','16:50','16:51'],
      ['hizen_asahi','16:54','16:55'],['tosu','16:59',null]
    ])
  };

  // 途中駅始発・途中駅発着列車。各列車の実際の進行方向も保持する。
  const INTERMEDIATE_DEPARTURES = [
    ['kurume','04:51','hakata','local','2320M','up'],
    ['kurume','05:23','hakata','local','2322M','up'],
    ['araki','05:48','hakata','local','2324M','up'],
    ['arao','05:25','hakata','local','2326M','up'],
    ['araki','06:23','hakata','local','2330M','up'],
    ['tosu','06:47','hakata','local','130M','up'],
    ['tosu','06:54','hakata','rapid','1820M','up'],
    ['hainuzuka','06:32','hakata','local','2332M','up'],
    ['uto','06:04','omuta','local','5320M','up'],
    ['arisa','06:37','nagasu','local','5322M','up'],
    ['tosu','06:45','omuta','local','325M','down'],
    ['tosu','07:24','yatsushiro','local','5329M','down'],
    ['tosu','07:32','kurume','local','1829D','down'],
    ['tosu','08:31','arao','local','331M','down']
  ];


  EXACT_BY_ORIGIN_TIME['kurume|04:51'] = {
    trainNumber: '2320M',
    stops: buildExactRoute('kurume', 'hakata', 'up', [
      ['kurume',null,'04:51'],['hizen_asahi','04:54','04:55'],['tosu','04:58','04:59'],
      ['tashiro','05:01','05:01'],['yayoigaoka','05:03','05:04'],['kiyama','05:06','05:07'],
      ['keyakidai','05:09','05:09'],['haruda','05:11','05:12'],['tenpaizan','05:15','05:16'],
      ['futsukaichi','05:18','05:18'],['tofuro_minami','05:20','05:21'],['mizuki','05:23','05:23'],
      ['onojo','05:25','05:26'],['kasuga','05:27','05:28'],['minami_fukuoka','05:30','05:31'],
      ['sasabaru','05:33','05:33'],['takeshita','05:36','05:36'],['hakata','05:40',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['kurume|05:23'] = {
    trainNumber: '2322M',
    stops: buildExactRoute('kurume', 'hakata', 'up', [
      ['kurume',null,'05:23'],['hizen_asahi','05:26','05:26'],['tosu','05:30','05:31'],
      ['tashiro','05:33','05:33'],['yayoigaoka','05:36','05:36'],['kiyama','05:38','05:39'],
      ['keyakidai','05:41','05:42'],['haruda','05:44','05:45'],['tenpaizan','05:48','05:49'],
      ['futsukaichi','05:51','05:52'],['tofuro_minami','05:54','05:54'],['mizuki','05:57','05:57'],
      ['onojo','05:59','06:00'],['kasuga','06:02','06:02'],['minami_fukuoka','06:04','06:05'],
      ['sasabaru','06:07','06:08'],['takeshita','06:10','06:11'],['hakata','06:14',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['araki|05:48'] = {
    trainNumber: '2324M',
    stops: buildExactRoute('araki', 'hakata', 'up', [
      ['araki',null,'05:48'],['kurume','05:52','05:53'],['hizen_asahi','05:56','05:57'],
      ['tosu','06:01','06:03'],['tashiro','06:04','06:05'],['yayoigaoka','06:07','06:08'],
      ['kiyama','06:10','06:10'],['keyakidai','06:12','06:13'],['haruda','06:15','06:16'],
      ['tenpaizan','06:19','06:19'],['futsukaichi','06:22','06:22'],['tofuro_minami','06:24','06:25'],
      ['mizuki','06:27','06:27'],['onojo','06:29','06:30'],['kasuga','06:32','06:32'],
      ['minami_fukuoka','06:34','06:35'],['sasabaru','06:37','06:38'],['takeshita','06:41','06:41'],
      ['hakata','06:45',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['arao|05:25'] = {
    trainNumber: '2326M',
    stops: buildExactRoute('arao', 'hakata', 'up', [
      ['arao',null,'05:25'],['omuta','05:29','05:29'],['ginsui','05:32','05:33'],
      ['yoshino','05:35','05:36'],['wataze','05:38','05:39'],['minami_setaka','05:42','05:43'],
      ['setaka','05:45','05:46'],['chikugo_funagoya','05:48','05:49'],['hainuzuka','05:52','05:53'],
      ['nishimuta','05:56','05:57'],['araki','06:00','06:00'],['kurume','06:05','06:05'],
      ['hizen_asahi','06:08','06:09'],['tosu','06:13','06:14'],['tashiro','06:16','06:16'],
      ['yayoigaoka','06:19','06:19'],['kiyama','06:22','06:22'],['keyakidai','06:24','06:25'],
      ['haruda','06:27','06:28'],['tenpaizan','06:31','06:31'],['futsukaichi','06:34','06:34'],
      ['tofuro_minami','06:36','06:37'],['mizuki','06:39','06:40'],['onojo','06:41','06:42'],
      ['kasuga','06:44','06:44'],['minami_fukuoka','06:47','06:48'],['sasabaru','06:50','06:51'],
      ['takeshita','06:53','06:54'],['hakata','06:57',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['tosu|06:45'] = {
    trainNumber: '325M',
    stops: buildExactRoute('tosu', 'omuta', 'down', [
      ['tosu',null,'06:45'],['hizen_asahi','06:48','06:49'],['kurume','06:53','06:53'],
      ['araki','06:57','06:58'],['nishimuta','07:01','07:01'],['hainuzuka','07:05','07:06'],
      ['chikugo_funagoya','07:09','07:10'],['setaka','07:13','07:13'],
      ['minami_setaka','07:16','07:17'],['wataze','07:20','07:21'],
      ['yoshino','07:24','07:24'],['ginsui','07:27','07:27'],['omuta','07:31',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['tosu|07:24'] = {
    trainNumber: '5329M',
    stops: buildExactRoute('tosu', 'yatsushiro', 'down', [
      ['tosu',null,'07:24'],['hizen_asahi','07:28','07:29'],['kurume','07:32','07:32'],
      ['araki','07:36','07:37'],['nishimuta','07:40','07:40'],['hainuzuka','07:44','07:44'],
      ['chikugo_funagoya','07:48','07:48'],['setaka','07:51','07:51'],
      ['minami_setaka','07:54','07:54'],['wataze','07:58','07:58'],
      ['yoshino','08:01','08:01'],['ginsui','08:04','08:05'],['omuta','08:08','08:10'],
      ['arao','08:14','08:15'],['minami_arao','08:18','08:18'],['nagasu','08:23','08:23'],
      ['ohnoshita','08:27','08:28'],['tamana','08:32','08:32'],['higo_ikura','08:36','08:37'],
      ['konoha','08:40','08:41'],['tabaruzaka','08:44','08:45'],['ueki','08:49','08:49'],
      ['nishisato','08:53','08:53'],['sojo_daigakumae','08:56','08:57'],
      ['kami_kumamoto','08:59','09:00'],['kumamoto','09:04','09:06'],
      ['nishi_kumamoto','09:11','09:11'],['kawashiri','09:14','09:15'],
      ['tomiai','09:18','09:19'],['uto','09:22','09:22'],['matsubase','09:26','09:26'],
      ['ogawa','09:31','09:32'],['arisa','09:36','09:36'],['chitcho','09:40','09:40'],
      ['shin_yatsushiro','09:42','09:43'],['yatsushiro','09:46',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['tosu|07:32'] = {
    trainNumber: '1829D',
    stops: buildExactRoute('tosu', 'kurume', 'down', [
      ['tosu',null,'07:32'],['hizen_asahi','07:36','07:36'],['kurume','07:40',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['tosu|08:31'] = {
    trainNumber: '331M',
    stops: buildExactRoute('tosu', 'arao', 'down', [
      ['tosu',null,'08:31'],['hizen_asahi','08:35','08:35'],['kurume','08:39','08:39'],
      ['araki','08:44','08:44'],['nishimuta','08:47','08:48'],['hainuzuka','08:51','08:52'],
      ['chikugo_funagoya','08:55','08:56'],['setaka','08:58','08:59'],
      ['minami_setaka','09:01','09:02'],['wataze','09:05','09:06'],
      ['yoshino','09:08','09:09'],['ginsui','09:12','09:12'],['omuta','09:15','09:16'],
      ['arao','09:20',null]
    ])
  };


  EXACT_BY_ORIGIN_TIME['araki|06:23'] = {
    trainNumber: '2330M',
    stops: buildExactRoute('araki', 'hakata', 'up', [
      ['araki',null,'06:23'],['kurume','06:28','06:28'],['hizen_asahi','06:31','06:32'],
      ['tosu','06:36','06:36'],['tashiro','06:38','06:38'],['yayoigaoka','06:41','06:41'],
      ['kiyama','06:44','06:48'],['keyakidai','06:51','06:51'],['haruda','06:53','06:54'],
      ['tenpaizan','06:57','06:58'],['futsukaichi','07:00','07:00'],['tofuro_minami','07:02','07:03'],
      ['mizuki','07:05','07:06'],['onojo','07:07','07:08'],['kasuga','07:10','07:10'],
      ['minami_fukuoka','07:12','07:13'],['sasabaru','07:15','07:16'],['takeshita','07:18','07:19'],
      ['hakata','07:22',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['tosu|06:47'] = {
    trainNumber: '130M',
    stops: buildExactRoute('tosu', 'hakata', 'up', [
      ['tosu',null,'06:47'],['tashiro','06:49','06:50'],['yayoigaoka','06:52','06:53'],
      ['kiyama','06:55','06:56'],['keyakidai','06:58','06:58'],['haruda','07:01','07:02'],
      ['tenpaizan','07:05','07:06'],['futsukaichi','07:08','07:12'],['tofuro_minami','07:15','07:15'],
      ['mizuki','07:18','07:18'],['onojo','07:20','07:21'],['kasuga','07:23','07:23'],
      ['minami_fukuoka','07:25','07:26'],['sasabaru','07:29','07:29'],['takeshita','07:32','07:33'],
      ['hakata','07:36',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['tosu|06:54'] = {
    trainNumber: '1820M',
    stops: buildExactRoute('tosu', 'hakata', 'up', [
      ['tosu',null,'06:54'],['tashiro',null,null,true],['yayoigaoka',null,null,true],
      ['kiyama','07:01','07:01'],['keyakidai',null,null,true],['haruda','07:05','07:06'],
      ['tenpaizan',null,null,true],['futsukaichi','07:10','07:11'],['tofuro_minami',null,null,true],
      ['mizuki',null,null,true],['onojo','07:16','07:17'],['kasuga',null,null,true],
      ['minami_fukuoka','07:19','07:20'],['sasabaru','07:22','07:23'],
      ['takeshita','07:25','07:26'],['hakata','07:29',null]
    ])
  };
  EXACT_BY_ORIGIN_TIME['hainuzuka|06:32'] = {
    trainNumber: '2332M',
    stops: buildExactRoute('hainuzuka', 'hakata', 'up', [
      ['hainuzuka',null,'06:32'],['nishimuta','06:36','06:37'],['araki','06:40','06:40'],
      ['kurume','06:45','06:46'],['hizen_asahi','06:49','06:50'],['tosu','06:54','06:59'],
      ['tashiro','07:01','07:02'],['yayoigaoka','07:04','07:05'],['kiyama','07:08','07:08'],
      ['keyakidai','07:10','07:11'],['haruda','07:14','07:14'],['tenpaizan','07:18','07:19'],
      ['futsukaichi','07:21','07:22'],['tofuro_minami','07:24','07:24'],['mizuki','07:27','07:28'],
      ['onojo','07:30','07:31'],['kasuga','07:33','07:33'],['minami_fukuoka','07:36','07:39'],
      ['sasabaru','07:42','07:43'],['takeshita','07:46','07:46'],['hakata','07:50',null]
    ])
  };


  EXACT_BY_ORIGIN_TIME['hakata|06:00'] = {
    trainNumber: '2001H',
    displayName: 'リレーかもめ1号',
    stops: buildExactRoute('hakata', 'tosu', 'down', [
      ['hakata',null,'06:00'],['takeshita',null,null,true],['sasabaru',null,null,true],
      ['minami_fukuoka',null,null,true],['kasuga',null,null,true],['onojo',null,null,true],
      ['mizuki',null,null,true],['tofuro_minami',null,null,true],['futsukaichi','06:10','06:11'],
      ['tenpaizan',null,null,true],['haruda',null,null,true],['keyakidai',null,null,true],
      ['kiyama',null,null,true],['yayoigaoka',null,null,true],['tashiro',null,null,true],
      ['tosu','06:21','06:22']
    ])
  };
  EXACT_BY_ORIGIN_TIME['hakata|07:43'] = {
    trainNumber: '81D',
    displayName: 'ゆふ1号',
    stops: buildExactRoute('hakata', 'kurume', 'down', [
      ['hakata',null,'07:43'],['takeshita',null,null,true],['sasabaru',null,null,true],
      ['minami_fukuoka',null,null,true],['kasuga',null,null,true],['onojo',null,null,true],
      ['mizuki',null,null,true],['tofuro_minami',null,null,true],['futsukaichi','07:59','07:59'],
      ['tenpaizan',null,null,true],['haruda',null,null,true],['keyakidai',null,null,true],
      ['kiyama',null,null,true],['yayoigaoka',null,null,true],['tashiro',null,null,true],
      ['tosu','08:13','08:15'],['hizen_asahi',null,null,true],['kurume','08:23','08:25']
    ])
  };

  const DESTINATION_NAMES = {};
  STATIONS.forEach(function(station) { DESTINATION_NAMES[station.id] = station.name; });

  function makeDepartureTrain(originId, departure, index, direction) {
    const time = departure[0];
    const destinationId = departure[1];
    const type = departure[2];
    const exactCandidate = EXACT_BY_ORIGIN_TIME[originId + '|' + time] || null;
    const exact = exactCandidate && exactCandidate.stops.length > 1
      ? (STATIONS.findIndex(function(st) { return st.id === exactCandidate.stops[exactCandidate.stops.length - 1].stationId; }) >
         STATIONS.findIndex(function(st) { return st.id === exactCandidate.stops[0].stationId; }) ? 'down' : 'up') === direction
        ? exactCandidate
        : null
      : exactCandidate;
    const prefix = originId.slice(0, 1).toUpperCase() + '-';
    const id = exact ? exact.trainNumber : prefix + time.replace(':','') + '-' + (index + 1);
    const stops = exact
      ? exact.stops
      : buildEstimatedStops(originId, destinationId, direction, type, time);
    const destinationName = DESTINATION_NAMES[destinationId] || destinationId;
    const originName = DESTINATION_NAMES[originId] || originId;
    const typeName = TRAIN_TYPES[type].name;
    return {
      id: id,
      patternKey: id,
      name: exact ? (exact.displayName || exact.trainNumber) : (departure[3] || (typeName + ' ' + time + '発')) + ' ' + originName + '→' + destinationName,
      type: type,
      direction: direction,
      stops: stops,
      estimatedIntermediateTimes: stops.some(function(stop) { return stop.estimated; }),
      source: exact
        ? (stops.some(function(stop) { return stop.estimated; }) ? 'JR九州列車詳細時刻＋通過駅時刻補間' : 'JR九州列車詳細時刻')
        : 'JR九州駅別発車時刻＋途中時刻補間'
    };
  }

  const BASE_TRAINS = [];
  HAKATA_DEPARTURES.forEach(function(departure, index) {
    BASE_TRAINS.push(makeDepartureTrain('hakata', departure, index, 'down'));
  });
  HAKATA_EXPRESS_DEPARTURES.forEach(function(departure, index) {
    BASE_TRAINS.push(makeDepartureTrain('hakata', departure, index, 'down'));
  });
  YATSUSHIRO_DEPARTURES.forEach(function(departure, index) {
    BASE_TRAINS.push(makeDepartureTrain('yatsushiro', departure, index, 'up'));
  });
  KUMAMOTO_DOWN_DEPARTURES.forEach(function(departure, index) {
    BASE_TRAINS.push(makeDepartureTrain('kumamoto', departure, index, 'down'));
  });
  KUMAMOTO_UP_DEPARTURES.forEach(function(departure, index) {
    BASE_TRAINS.push(makeDepartureTrain('kumamoto', departure, index, 'up'));
  });
  INTERMEDIATE_DEPARTURES.forEach(function(departure, index) {
    const originId = departure[0];
    BASE_TRAINS.push(makeDepartureTrain(
      originId,
      [departure[1], departure[2], departure[3], departure[4]],
      index,
      departure[5]
    ));
  });

  // 運転対象は博多〜熊本。熊本以南の駅・列車をモデルから除外する。
  const KUMAMOTO_INDEX = STATIONS.findIndex(function(station) { return station.id === 'kumamoto'; });
  const ROUTE_STATIONS = STATIONS.slice(0, KUMAMOTO_INDEX + 1);
  const ROUTE_LENGTH_KM = ROUTE_STATIONS[ROUTE_STATIONS.length - 1].distance;
  const ROUTE_BASE_TRAINS = BASE_TRAINS.map(function(baseTrain) {
    const originalOriginIndex = STATIONS.findIndex(function(station) {
      return station.id === baseTrain.stops[0].stationId;
    });
    // 熊本より南を始発とする列車は、熊本以北だけを切り出して運転させない。
    if (originalOriginIndex > KUMAMOTO_INDEX) return null;
    const routeStops = baseTrain.stops.filter(function(stop) {
      return STATIONS.findIndex(function(station) { return station.id === stop.stationId; }) <= KUMAMOTO_INDEX;
    });
    if (routeStops.length < 2) return null;
    const clipped = routeStops.length !== baseTrain.stops.length;
    if (clipped && routeStops[routeStops.length - 1].stationId === 'kumamoto') {
      routeStops[routeStops.length - 1] = Object.assign({}, routeStops[routeStops.length - 1], {
        dep: 0, pass: false, origPass: false
      });
    }
    return Object.assign({}, baseTrain, {
      name: clipped ? baseTrain.name.split('→')[0] + '→熊本' : baseTrain.name,
      stops: routeStops
    });
  }).filter(Boolean);

  TrainGame.CONFIG = {
    START_TIME: START_TIME,
    CYCLE_DURATION: CYCLE_DURATION,
    TRAIN_TYPES: TRAIN_TYPES,
    STATIONS: ROUTE_STATIONS,
    ROUTE_LENGTH_KM: ROUTE_LENGTH_KM,
    TRACK_SECTIONS: TRACK_SECTIONS,
    TIMETABLE_META: {
      baseDate: '2026-12-02',
      revision: '2026年11月号',
      route: '博多〜熊本',
      stationCount: ROUTE_STATIONS.length,
      serviceCount: ROUTE_BASE_TRAINS.length,
      fullyExactServiceCount: ROUTE_BASE_TRAINS.filter(function(train) { return !train.estimatedIntermediateTimes; }).length,
      interpolatedServiceCount: ROUTE_BASE_TRAINS.filter(function(train) { return train.estimatedIntermediateTimes; }).length
    },
    get BASE_CYCLE_TRAINS() {
      return ROUTE_BASE_TRAINS;
    },
    makeTrainId: function(pattern, cycleIndex) {
      return pattern.id + '-D' + cycleIndex;
    },
    generateCycleTrains: function(cycleIndex) {
      const offset = cycleIndex * CYCLE_DURATION;
      return ROUTE_BASE_TRAINS.map(function(baseTrain) {
        const id = baseTrain.id + '-D' + cycleIndex;
        const stops = baseTrain.stops.map(function(stop) {
          return Object.assign({}, stop, {
            arr: stop.arr > 0 ? stop.arr + offset : 0,
            dep: stop.dep > 0 ? stop.dep + offset : 0,
            origArr: stop.arr > 0 ? stop.arr + offset : 0,
            origDep: stop.dep > 0 ? stop.dep + offset : 0,
            pass: !!stop.pass,
            origPass: !!stop.origPass,
            cancelled: false
          });
        });
        return {
          id: id,
          patternKey: baseTrain.patternKey,
          name: baseTrain.name,
          type: baseTrain.type,
          direction: baseTrain.direction,
          stops: stops,
          cycleIndex: cycleIndex,
          turnaroundTrainId: null,
          minTurnaroundTime: TRAIN_TYPES[baseTrain.type].minTurnaroundTime,
          connections: [],
          estimatedIntermediateTimes: !!baseTrain.estimatedIntermediateTimes,
          source: baseTrain.source
        };
      });
    },
    DELAY_EVENTS: [
      { type: 'crossing_alert', title: '踏切安全確認', minDelay: 120, maxDelay: 240 },
      { type: 'wind_slowdown', title: '強風に伴う徐行運転', minDelay: 90, maxDelay: 180 },
      { type: 'door_reopening', title: '乗降混雑・ドア点検', minDelay: 60, maxDelay: 150 },
      { type: 'passenger_medical', title: '急病人救護対応', minDelay: 150, maxDelay: 270 }
    ]
  };
})();
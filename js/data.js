/* JR九州 鹿児島本線 博多〜八代 路線・時刻データ
 * 駅順・キロ程は既存の路線資料を保持。
 * 発車時刻はJR九州公式駅別時刻表をもとに収録。途中駅の時刻は未収録。
 */
window.RAIL_DATA = {
  timetableDate: "2026-12-02",
  timetableLabel: "平日ダイヤ（2026年12月2日・水）",
  source: {
    kumamotoDown: "https://www.jrkyushu-timetable.jp/cgi-bin/sp/sp-tt_dep.cgi/2862603/",
    kumamotoUp: "https://www.jrkyushu-timetable.jp/cgi-bin/sp/sp-tt_dep.cgi/2862602/"
  },
  destinationNames: {omuta:'大牟田',tosu:'鳥栖',arao:'荒尾',futsukaichi:'二日市',minami_fukuoka:'南福岡',hainuzuka:'羽犬塚',kurume:'久留米',araki:'荒木',nagasu:'長洲',shin_yatsushiro:'新八代',tamana:'玉名',ginsui:'銀水',ueki:'植木',kumamoto:'熊本',higo_ozu:'肥後大津',haiki:'早岐',kohoku:'江北',hakata:'博多',yatsushiro:'八代',arisa:'有佐'},
  stationRows: [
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
  ],
  exactTrains: [
    {
      number: "2321M", type: "local", name: "普通 2321M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0001/00011001.html?t=2828302l&d=20261202",
      path: [["hakata","05:13"],["takeshita","05:18"],["sasabaru","05:21"],["minami_fukuoka","05:26"],["kasuga","05:28"],["onojo","05:31"],["mizuki","05:33"],["tofuro_minami","05:36"],["futsukaichi","05:38"],["tenpaizan","05:41"],["haruda","05:45"],["keyakidai","05:48"],["kiyama","05:50"],["yayoigaoka","05:53"],["tashiro","05:56"],["tosu","06:02"],["hizen_asahi","06:06"],["kurume","06:10"],["araki","06:14"],["nishimuta","06:18"],["hainuzuka","06:22"],["chikugo_funagoya","06:26"],["setaka","06:29"],["minami_setaka","06:32"],["wataze","06:36"],["yoshino","06:39"],["ginsui","06:43"],["omuta","06:46"]]
    },
    {
      number: "2121M", type: "local", name: "普通 2121M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0025/00251101.html?t=2828302l&d=20261202",
      path: [["hakata","05:52"],["takeshita","05:56"],["sasabaru","06:00"],["minami_fukuoka","06:06"],["kasuga","06:09"],["onojo","06:12"],["mizuki","06:14"],["tofuro_minami","06:18"],["futsukaichi","06:20"],["tenpaizan","06:23"],["haruda","06:27"],["keyakidai","06:30"],["kiyama","06:33"],["yayoigaoka","06:36"],["tashiro","06:39"],["tosu","06:41"]]
    },
    {
      number: "1321M", type: "rapid", name: "快速 1321M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0016/00160301.html?t=2828302l&d=20261202",
      path: [["hakata","06:20"],["takeshita","06:25"],["sasabaru","06:28"],["minami_fukuoka","06:31"],["onojo","06:35"],["futsukaichi","06:40"],["haruda","06:49"],["kiyama","06:53"],["tosu","07:02"],["kurume","07:09"],["araki","07:13"],["hainuzuka","07:20"],["chikugo_funagoya","07:24"],["setaka","07:27"],["omuta","07:39"],["arao","07:43"]]
    },
    {"number":"2829M","type":"local","name":"普通 2829M","source":"https://www.jrkyushu-timetable.jp/sp/2612/0022/00222301.html?t=2828302l&d=20261202","path":[["hakata","06:35"],["takeshita","06:38"],["sasabaru","06:41"],["minami_fukuoka","06:44"],["kasuga","06:46"],["onojo","06:49"],["mizuki","06:51"],["tofuro_minami","06:54"],["futsukaichi","06:56"],["tenpaizan","06:59"],["haruda","07:02"],["keyakidai","07:05"],["kiyama","07:07"],["yayoigaoka","07:10"],["tashiro","07:13"],["tosu","07:20"]]},
    {"number":"2323M","type":"local","name":"普通 2323M","source":"https://www.jrkyushu-timetable.jp/sp/2612/0025/00251301.html?t=2828302l&d=20261202","path":[["hakata","06:56"],["takeshita","06:59"],["sasabaru","07:02"],["minami_fukuoka","07:05"],["kasuga","07:07"],["onojo","07:10"],["mizuki","07:12"],["tofuro_minami","07:15"],["futsukaichi","07:17"],["tenpaizan","07:20"],["haruda","07:23"],["keyakidai","07:26"],["kiyama","07:29"],["yayoigaoka","07:31"],["tashiro","07:34"],["tosu","07:38"],["hizen_asahi","07:42"],["kurume","07:48"],["araki","07:52"],["nishimuta","07:56"],["hainuzuka","08:00"],["chikugo_funagoya","08:03"],["setaka","08:06"],["minami_setaka","08:10"],["wataze","08:14"],["yoshino","08:17"],["ginsui","08:20"],["omuta","08:24"]]},
    {"number":"2325M","type":"local","name":"普通 2325M","source":"https://www.jrkyushu-timetable.jp/sp/2612/0024/00243101.html?t=2828302l&d=20261202","path":[["hakata","07:05"],["takeshita","07:09"],["sasabaru","07:12"],["minami_fukuoka","07:15"],["kasuga","07:17"],["onojo","07:19"],["mizuki","07:22"],["tofuro_minami","07:25"],["futsukaichi","07:31"],["tenpaizan","07:35"],["haruda","07:39"],["keyakidai","07:42"],["kiyama","07:44"],["yayoigaoka","07:47"],["tashiro","07:50"],["tosu","07:59"],["hizen_asahi","08:03"],["kurume","08:08"],["araki","08:14"],["nishimuta","08:18"],["hainuzuka","08:24"],["chikugo_funagoya","08:29"],["setaka","08:32"],["minami_setaka","08:36"],["wataze","08:39"],["yoshino","08:43"],["ginsui","08:46"],["omuta","08:50"],["arao","08:54"]]},
    {"number":"2123M","type":"local","name":"普通 2123M","source":"https://www.jrkyushu-timetable.jp/sp/2612/0025/00251401.html?t=2828302l&d=20261202","path":[["hakata","07:20"],["takeshita","07:23"],["sasabaru","07:26"],["minami_fukuoka","07:30"],["kasuga","07:32"],["onojo","07:35"],["mizuki","07:37"],["tofuro_minami","07:40"],["futsukaichi","07:42"]]},
    {"number":"2125M","type":"local","name":"普通 2125M","source":"https://www.jrkyushu-timetable.jp/sp/2612/0025/00251501.html?t=2828302l&d=20261202","path":[["hakata","07:25"],["takeshita","07:29"],["sasabaru","07:32"],["minami_fukuoka","07:34"]]},
    {"number":"3223M","type":"rapid","name":"快速 3223M","source":"https://www.jrkyushu-timetable.jp/sp/2612/0024/00248501.html?t=2828302l&d=20261202","path":[["hakata","07:46"],["minami_fukuoka","07:56"]]},
    {"number":"4221M","type":"rapid","name":"快速 4221M","source":"https://www.jrkyushu-timetable.jp/sp/2612/0021/00214201.html?t=2828302l&d=20261202","path":[["hakata","07:52"],["minami_fukuoka","08:03"],["onojo","08:07"],["futsukaichi","08:12"],["haruda","08:17"],["kiyama","08:21"],["tosu","08:27"],["kurume","08:34"],["araki","08:38"],["hainuzuka","08:44"]]}
    ,
    {
      number: "2127M", type: "local", name: "普通 2127M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0025/00251601.html?t=2828302l&d=20261202",
      path: [["hakata","07:33"],["takeshita","07:37"],["sasabaru","07:40"],["minami_fukuoka","07:43"],["kasuga","07:45"],["onojo","07:48"],["mizuki","07:50"],["tofuro_minami","07:53"],["futsukaichi","07:55"],["tenpaizan","07:58"],["haruda","08:05"],["keyakidai","08:08"],["kiyama","08:11"],["yayoigaoka","08:17"],["tashiro","08:21"],["tosu","08:23"]]
    },
    {
      number: "127M", type: "local", name: "普通 127M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0020/00200101.html?t=2828302l&d=20261202",
      path: [["hakata","07:41"],["takeshita","07:44"],["sasabaru","07:48"],["minami_fukuoka","07:54"],["kasuga","07:56"],["onojo","07:59"],["mizuki","08:01"],["tofuro_minami","08:04"],["futsukaichi","08:06"]]
    },
    {
      number: "2327M", type: "local", name: "普通 2327M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0025/00251701.html?t=2828302l&d=20261202",
      path: [["hakata","07:59"],["takeshita","08:02"],["sasabaru","08:05"],["minami_fukuoka","08:08"],["kasuga","08:11"],["onojo","08:13"],["mizuki","08:16"],["tofuro_minami","08:19"],["futsukaichi","08:21"],["tenpaizan","08:24"],["haruda","08:27"],["keyakidai","08:30"],["kiyama","08:37"],["yayoigaoka","08:40"],["tashiro","08:43"],["tosu","08:46"],["hizen_asahi","08:50"],["kurume","08:53"]]
    },
    {
      number: "129M", type: "local", name: "普通 129M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0015/00158601.html?t=2828302l&d=20261202",
      path: [["hakata","08:03"],["takeshita","08:07"],["sasabaru","08:10"],["minami_fukuoka","08:13"]]
    },
    {
      number: "2129M", type: "local", name: "普通 2129M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0020/00200401.html?t=2828302l&d=20261202",
      path: [["hakata","08:09"],["takeshita","08:17"],["sasabaru","08:20"],["minami_fukuoka","08:24"],["kasuga","08:26"],["onojo","08:28"],["mizuki","08:31"],["tofuro_minami","08:33"],["futsukaichi","08:36"]]
    },
    {
      number: "3225M", type: "rapid", name: "快速 3225M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0024/00248601.html?t=2828302l&d=20261202",
      path: [["hakata","08:19"],["minami_fukuoka","08:26"]]
    }
    ,
    {
      number: "131M", type: "local", name: "普通 131M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0025/00251801.html?t=2828302l&d=20261202",
      path: [["hakata","08:24"],["takeshita","08:28"],["sasabaru","08:31"],["minami_fukuoka","08:38"],["kasuga","08:40"],["onojo","08:42"],["mizuki","08:44"],["tofuro_minami","08:47"],["futsukaichi","08:53"],["tenpaizan","08:56"],["haruda","09:00"],["keyakidai","09:03"],["kiyama","09:05"],["yayoigaoka","09:08"],["tashiro","09:10"],["tosu","09:21"],["hizen_asahi","09:25"],["kurume","09:28"]]
    },
    {
      number: "133M", type: "local", name: "普通 133M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0020/00200601.html?t=2828302l&d=20261202",
      path: [["hakata","08:34"],["takeshita","08:38"],["sasabaru","08:41"],["minami_fukuoka","08:43"]]
    },
    {
      number: "4223M", type: "rapid", name: "快速 4223M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0024/00248701.html?t=2828302l&d=20261202",
      path: [["hakata","08:42"],["minami_fukuoka","08:50"],["onojo","08:54"],["futsukaichi","08:59"],["haruda","09:04"],["kiyama","09:12"],["tosu","09:18"]]
    },
    {
      number: "2133M", type: "local", name: "普通 2133M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0020/00200801.html?t=2828302l&d=20261202",
      path: [["hakata","08:49"],["takeshita","08:52"],["sasabaru","08:55"],["minami_fukuoka","09:03"],["kasuga","09:05"],["onojo","09:08"],["mizuki","09:10"],["tofuro_minami","09:13"],["futsukaichi","09:15"]]
    },
    {
      number: "135M", type: "local", name: "普通 135M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0017/00173601.html?t=2828302l&d=20261202",
      path: [["hakata","08:57"],["takeshita","09:01"],["sasabaru","09:04"],["minami_fukuoka","09:08"],["kasuga","09:10"],["onojo","09:12"],["mizuki","09:15"],["tofuro_minami","09:18"],["futsukaichi","09:20"],["tenpaizan","09:23"],["haruda","09:30"],["keyakidai","09:33"],["kiyama","09:38"],["yayoigaoka","09:41"],["tashiro","09:44"],["tosu","09:47"]]
    },
    {
      number: "3227M", type: "rapid", name: "快速 3227M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0024/00248801.html?t=2828302l&d=20261202",
      path: [["hakata","09:03"],["minami_fukuoka","09:11"]]
    }
    ,
    {
      number: "2131M", type: "local", name: "普通 2131M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0020/00200501.html?t=2828302l&d=20261202",
      path: [["hakata","08:27"],["takeshita","08:31"],["sasabaru","08:34"],["minami_fukuoka","08:37"]]
    }
,
    {
      number: "2135M", type: "local", name: "普通 2135M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0020/00200901.html?t=2828302l&d=20261202",
      path: [["hakata","09:13"],["takeshita","09:17"],["sasabaru","09:20"],["minami_fukuoka","09:25"],["kasuga","09:28"],["onojo","09:30"],["mizuki","09:32"],["tofuro_minami","09:35"],["futsukaichi","09:37"]]
    },
    {
      number: "4121M", type: "rapid", name: "快速 4121M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0024/00248901.html?t=2828302l&d=20261202",
      path: [["hakata","09:24"],["minami_fukuoka","09:33"],["onojo","09:36"],["futsukaichi","09:41"],["haruda","09:50"],["keyakidai","09:53"],["kiyama","09:56"],["yayoigaoka","09:58"],["tashiro","10:01"],["tosu","10:03"]]
    },
    {
      number: "137M", type: "local", name: "普通 137M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0020/00201101.html?t=2828302l&d=20261202",
      path: [["hakata","09:28"],["takeshita","09:32"],["sasabaru","09:35"],["minami_fukuoka","09:38"]]
    },
    {
      number: "139M", type: "local", name: "普通 139M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0025/00251901.html?t=2828302l&d=20261202",
      path: [["hakata","09:36"],["takeshita","09:40"],["sasabaru","09:43"],["minami_fukuoka","09:49"],["kasuga","09:52"],["onojo","09:54"],["mizuki","09:57"],["tofuro_minami","09:59"],["futsukaichi","10:02"],["tenpaizan","10:04"],["haruda","10:08"],["keyakidai","10:11"],["kiyama","10:13"],["yayoigaoka","10:16"],["tashiro","10:18"],["tosu","10:20"]]
    },
    {
      number: "2329M", type: "local", name: "普通 2329M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0025/00252001.html?t=2828302l&d=20261202",
      path: [["hakata","09:54"],["takeshita","09:58"],["sasabaru","10:01"],["minami_fukuoka","10:11"],["kasuga","10:14"],["onojo","10:16"],["mizuki","10:18"],["tofuro_minami","10:21"],["futsukaichi","10:26"],["tenpaizan","10:29"],["haruda","10:33"],["keyakidai","10:36"],["kiyama","10:38"],["yayoigaoka","10:41"],["tashiro","10:44"],["tosu","10:46"],["hizen_asahi","10:54"],["kurume","10:58"]]
    },
    {
      number: "3121M", type: "rapid", name: "快速 3121M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0026/00265301.html?t=2828302l&d=20261202",
      path: [["hakata","10:08"],["takeshita","10:16"],["sasabaru","10:20"],["minami_fukuoka","10:23"],["kasuga","10:25"],["onojo","10:28"],["mizuki","10:30"],["tofuro_minami","10:33"],["futsukaichi","10:36"]]
    },
    {
      number: "2137M", type: "local", name: "普通 2137M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0026/00267901.html?t=2828302l&d=20261202",
      path: [["hakata","10:18"],["takeshita","10:22"],["sasabaru","10:25"],["minami_fukuoka","10:28"]]
    },
    {
      number: "4123M", type: "rapid", name: "快速 4123M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0024/00249001.html?t=2828302l&d=20261202",
      path: [["hakata","10:26"],["minami_fukuoka","10:38"],["onojo","10:43"],["futsukaichi","10:48"],["haruda","10:53"],["kiyama","10:57"],["tosu","11:03"],["kurume","11:11"],["araki","11:16"],["hainuzuka","11:22"]]
    },
    {
      number: "2331M", type: "local", name: "普通 2331M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0025/00252101.html?t=2828302l&d=20261202",
      path: [["hakata","10:36"],["takeshita","10:40"],["sasabaru","10:44"],["minami_fukuoka","10:51"],["kasuga","10:53"],["onojo","10:56"],["mizuki","10:58"],["tofuro_minami","11:01"],["futsukaichi","11:07"],["tenpaizan","11:10"],["haruda","11:14"],["keyakidai","11:16"],["kiyama","11:19"],["yayoigaoka","11:21"],["tashiro","11:24"],["tosu","11:27"],["hizen_asahi","11:32"],["kurume","11:36"],["araki","11:40"]]
    },
    {
      number: "4125M", type: "rapid", name: "快速 4125M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0024/00249101.html?t=2828302l&d=20261202",
      path: [["hakata","10:56"],["minami_fukuoka","11:04"],["onojo","11:07"],["futsukaichi","11:19"],["haruda","11:24"],["kiyama","11:28"],["tosu","11:34"],["kurume","11:41"],["araki","11:46"],["hainuzuka","11:52"]]
    },
    {
      number: "2139M", type: "local", name: "普通 2139M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0026/00268001.html?t=2828302l&d=20261202",
      path: [["hakata","11:06"],["takeshita","11:10"],["sasabaru","11:13"],["minami_fukuoka","11:16"],["kasuga","11:18"],["onojo","11:21"],["mizuki","11:23"],["tofuro_minami","11:26"],["futsukaichi","11:28"]]
    },
    {
      number: "4127M", type: "rapid", name: "快速 4127M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0021/00214401.html?t=2828302l&d=20261202",
      path: [["hakata","11:26"],["minami_fukuoka","11:35"],["onojo","11:38"],["futsukaichi","11:44"],["haruda","11:53"],["keyakidai","11:56"],["kiyama","11:59"],["yayoigaoka","12:01"],["tashiro","12:04"],["tosu","12:06"]]
    },
    {
      number: "2141M", type: "local", name: "普通 2141M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0026/00268101.html?t=2828302l&d=20261202",
      path: [["hakata","11:33"],["takeshita","11:36"],["sasabaru","11:39"],["minami_fukuoka","11:49"],["kasuga","11:52"],["onojo","11:55"],["mizuki","11:57"],["tofuro_minami","12:00"],["futsukaichi","12:02"]]
    },
    {
      number: "2333M", type: "local", name: "普通 2333M", source: "https://www.jrkyushu-timetable.jp/sp/2612/0025/00252201.html?t=2828302l&d=20261202",
      path: [["hakata","11:47"],["takeshita","11:51"],["sasabaru","11:54"],["minami_fukuoka","12:00"],["kasuga","12:03"],["onojo","12:05"],["mizuki","12:08"],["tofuro_minami","12:10"],["futsukaichi","12:13"],["tenpaizan","12:15"],["haruda","12:22"],["keyakidai","12:25"],["kiyama","12:35"],["yayoigaoka","12:38"],["tashiro","12:41"],["tosu","12:43"],["hizen_asahi","12:48"],["kurume","12:51"]]
    }
  ],
  kumamotoDownDepartures: [
    ["05:59", "yatsushiro", "local"],
    ["06:30", "yatsushiro", "local"],
    ["06:44", "yatsushiro", "local"],
    ["07:12", "yatsushiro", "local"],
    ["07:27", "arisa", "local"],
    ["07:42", "yatsushiro", "local"],
    ["08:01", "yatsushiro", "local"],
    ["08:27", "yatsushiro", "local"],
    ["08:48", "yatsushiro", "local"],
    ["09:06", "yatsushiro", "local"],
    ["09:39", "yatsushiro", "local"],
    ["10:14", "yatsushiro", "local"],
    ["10:41", "yatsushiro", "local"],
    ["11:09", "yatsushiro", "local"],
    ["11:40", "yatsushiro", "local"],
    ["12:14", "yatsushiro", "local"],
    ["12:33", "yatsushiro", "local"],
    ["12:56", "yatsushiro", "local"],
    ["13:29", "yatsushiro", "local"],
    ["13:59", "yatsushiro", "local"],
    ["14:27", "yatsushiro", "local"],
    ["14:54", "yatsushiro", "local"],
    ["15:33", "yatsushiro", "local"],
    ["15:57", "yatsushiro", "local"],
    ["16:22", "yatsushiro", "local"],
    ["16:47", "yatsushiro", "local"],
    ["17:11", "yatsushiro", "local"],
    ["17:31", "yatsushiro", "local"],
    ["17:50", "yatsushiro", "local"],
    ["18:10", "yatsushiro", "local"],
    ["18:23", "yatsushiro", "local"],
    ["18:44", "yatsushiro", "local"],
    ["19:04", "yatsushiro", "local"],
    ["19:22", "yatsushiro", "local"],
    ["19:43", "yatsushiro", "local"],
    ["19:57", "yatsushiro", "local"],
    ["20:21", "yatsushiro", "local"],
    ["20:46", "yatsushiro", "local"],
    ["21:22", "yatsushiro", "local"],
    ["22:00", "yatsushiro", "local"],
    ["22:32", "yatsushiro", "local"],
    ["23:16", "yatsushiro", "local"],
    ["23:42", "yatsushiro", "local"]
  ],
  kumamotoUpDepartures: [
    ["05:27", "omuta", "local"],
    ["05:54", "omuta", "local"],
    ["06:24", "omuta", "local"],
    ["06:54", "ginsui", "local"],
    ["07:11", "nagasu", "local"],
    ["07:29", "tosu", "local"],
    ["07:49", "ueki", "local"],
    ["08:01", "nagasu", "local"],
    ["08:19", "omuta", "local"],
    ["08:30", "tosu", "local"],
    ["08:45", "tosu", "rapid"],
    ["09:10", "omuta", "local"],
    ["09:27", "tamana", "local"],
    ["09:53", "tosu", "local"],
    ["10:14", "ginsui", "local"],
    ["10:46", "ginsui", "local"],
    ["11:12", "tamana", "local"],
    ["11:44", "ginsui", "local"],
    ["12:14", "tamana", "local"],
    ["12:46", "ginsui", "local"],
    ["13:17", "tamana", "local"],
    ["13:48", "ginsui", "local"],
    ["14:18", "tamana", "local"],
    ["14:46", "tosu", "local"],
    ["15:23", "tosu", "local"],
    ["15:58", "hakata", "rapid"],
    ["16:21", "ginsui", "local"],
    ["16:48", "ueki", "local"],
    ["17:07", "ginsui", "local"],
    ["17:34", "ginsui", "local"],
    ["18:09", "ginsui", "local"],
    ["18:37", "ginsui", "local"],
    ["19:04", "ginsui", "local"],
    ["19:26", "ginsui", "local"],
    ["20:07", "ginsui", "local"],
    ["20:43", "tosu", "local"],
    ["21:23", "tamana", "local"],
    ["21:51", "hakata", "local"],
    ["22:31", "omuta", "local"],
    ["23:36", "omuta", "local"]
  ]
};

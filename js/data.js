/* JR九州 豊肥本線 熊本〜肥後大津 路線データ
 * 初期列車スジは未登録。公式時刻表を確認後、順次追加する。
 */
window.RAIL_DATA = {
  timetableDate: "2026-12-02",
  timetableLabel: "平日ダイヤ（初期スジ未登録）",
  destinationNames: {kumamoto:"熊本",higo_ozu:"肥後大津"},
  stationRows: [
    ["kumamoto","熊本",0.0,null,true],
    ["heisei","平成",2.7,null,false],
    ["minami_kumamoto","南熊本",3.6,null,false],
    ["shin_suizenji","新水前寺",5.2,null,true],
    ["suizenji","水前寺",5.8,null,false],
    ["tokai_gakuenmae","東海学園前",7.8,null,false],
    ["tatsutaguchi","竜田口",8.9,null,false],
    ["musashizuka","武蔵塚",12.9,null,false],
    ["hikari_no_mori","光の森",14.8,null,false],
    ["sanrigi","三里木",15.8,null,false],
    ["haramizu","原水",18.9,null,false],
    ["higo_ozu","肥後大津",22.6,null,true]
  ],
  exactTrains: [],
  kumamotoDownDepartures: [],
  kumamotoUpDepartures: []
};

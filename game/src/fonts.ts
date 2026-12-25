// The same letters on every device. Both files are cut from open fonts by
// assets/fonts/cut.py and hold only the characters the game uses.
export const print = '"Kadori Print","Songti TC","Noto Serif TC","PMingLiU",serif'
export const brush = '"Kadori Brush","Kaiti TC","DFKai-SB",serif'
// Everything a sign painter has written so far. cut.py reads this line.
export const brushed = '卡哆里樂園售票亭旋轉木馬咖啡杯八爪章魚雲霄飛車出口鬼屋失物招領員工辦公室'

// Boards and papers are painted once, so the game waits for these. The page
// itself uses the first one too, see index.html.
export async function loadFonts(version: string) {
  await Promise.all([['Kadori Print', 'print'], ['Kadori Brush', 'brush']].map(async ([family, file]) => {
    try {
      document.fonts.add(await new FontFace(family, `url(/assets/${file}.woff2?v=${version})`).load())
    } catch (error) {
      console.warn(`字型 ${file} 未載入，改用裝置的字型。`, error)
    }
  }))
}

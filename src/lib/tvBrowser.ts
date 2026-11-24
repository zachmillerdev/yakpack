// Whether this is a TV's own web browser, going by its user agent. TVs say so in different ways: LG ("Web0S",
// "SmartTV"), Samsung ("Tizen", "SMART-TV"), older LGs ("NetCast"), Android and Google TV, Fire TV ("AFT…"),
// Sony ("BRAVIA"), Philips, Panasonic ("Viera"), Sharp ("Aquos"), Vizio, Roku, and Europe's HbbTV. A TV not on the
// list is treated as a computer.
const TV = /smart-?tv|web0s|netcast|tizen.*tv|hbbtv|android ?tv|google ?tv|\baft[a-z]|bravia|philipstv|viera|aquos|vizio|roku/i;

export function isTvBrowser(userAgent: string = navigator.userAgent): boolean {
  return TV.test(userAgent);
}

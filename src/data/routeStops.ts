import type { LocalizedText } from "./uiStrings";

export type StopId =
  | "ankara"
  | "kayseri"
  | "sivas"
  | "erzincan"
  | "erzurum"
  | "kars";

export interface StopPalette {
  bg: string;
  surface: string;
  accent: string;
  accentMuted: string;
  text: string;
  textMuted: string;
  glow: string;
}

export interface StopCoordinates {
  lat: number;
  lng: number;
}

export interface SvgPoint {
  x: number;
  y: number;
}

export interface RouteStop {
  id: StopId;
  order: number;
  name: string;
  stationName: LocalizedText;
  region: LocalizedText;
  stampLabel: LocalizedText;
  km: number;
  altitudeMeters: number;
  arrivalTime: string;
  elapsedTime: string;
  coordinates: StopCoordinates;
  svgPoint: SvgPoint;
  tagline: LocalizedText;
  editorialTitle: LocalizedText;
  editorialBody: LocalizedText;
  highlight: LocalizedText;
  image: string;
  imageAlt: LocalizedText;
  windowImage: string;
  windowImageAlt: LocalizedText;
  palette: StopPalette;
}

export interface JourneySummary {
  title: LocalizedText;
  subtitle: LocalizedText;
  totalKm: number;
  maxAltitudeMeters: number;
  totalStops: number;
  estimatedDuration: LocalizedText;
  mapViewBox: string;
}

export const JOURNEY_SUMMARY: JourneySummary = {
  title: {
    en: "The Eastern Express: Winter Journey from Ankara to Kars",
    tr: "Doğu Ekspresi: Ankara'dan Kars'a Kış Yolculuğu",
  },
  subtitle: {
    en: "A 1,310-kilometer winter rail story unfolding across Central Anatolia's snowbound steppe to the eastern highlands of Kars.",
    tr: "İç Anadolu bozkırından Doğu Anadolu yaylalarına, kar altındaki 1.310 kilometrelik raylarda ağır ağır açılan 26 saatlik kış hikayesi.",
  },
  totalKm: 1310,
  maxAltitudeMeters: 1890,
  totalStops: 6,
  estimatedDuration: {
    en: "26 Hours",
    tr: "26 Saat",
  },
  mapViewBox: "0 0 1000 500",
};

export const ROUTE_STOPS: readonly RouteStop[] = [
  {
    id: "ankara",
    order: 1,
    name: "Ankara",
    stationName: {
      en: "Ankara Historic Station",
      tr: "Ankara Tarihi Garı",
    },
    region: {
      en: "Central Anatolia",
      tr: "İç Anadolu",
    },
    stampLabel: {
      en: "ANKARA GAR · DEP 17:55",
      tr: "ANKARA GAR · HAREKET 17:55",
    },
    km: 0,
    altitudeMeters: 850,
    arrivalTime: "17:55",
    elapsedTime: "00:00",
    coordinates: { lat: 39.9364, lng: 32.8436 },
    svgPoint: { x: 384, y: 200 },
    tagline: {
      en: "First steel on winter frost beneath the capital dusk",
      tr: "Başkentin akşam ayazında raylara ilk dokunuş",
    },
    editorialTitle: {
      en: "Departure Beneath the Station Clock",
      tr: "Gar Saatinin Altında Hareket",
    },
    editorialBody: {
      en: "Near six o'clock, the limestone facade of the 1937 station slips into blue twilight. Amber platform lanterns cut through drifting snow as sleeper compartments light up one by one, and the locomotive sounds its first whistle toward the east.",
      tr: "Saat altıya yaklaşırken tarihi garın kalker cephesi mavi saate bürünür. Peron lambalarının sarı ışığı ince kar tanelerinin arasında uzanırken yataklı vagonların sıcak pencereleri yanar ve lokomotif doğuya doğru ilk düdüğünü çalar.",
    },
    highlight: {
      en: "1937 Art Deco terminal and evening platform departure",
      tr: "1937 tarihli Art Deco gar binası ve perondan akşam ayrılışı",
    },
    image: "/images/stops/ankara.jpg",
    imageAlt: {
      en: "Winter illustration of the Eastern Express departing Ankara Historic Station in falling snow",
      tr: "Kar yağışı altında Ankara Tarihi Garı önünde hareket eden Doğu Ekspresi illüstrasyonu",
    },
    windowImage: "/images/windows/ankara.jpg",
    windowImageAlt: {
      en: "View from the sleeper compartment window onto the snow-dusted 1937 Art Deco limestone platform of Ankara Historic Station glowing under amber lanterns at dusk",
      tr: "Yataklı kompartıman penceresinden akşam alacakaranlığında sarı fenerlerle aydınlanan karlı 1937 yapımı Ankara Tarihi Garı peronuna bakış",
    },
    palette: {
      bg: "#0E131B",
      surface: "#161E2A",
      accent: "#E09F3E",
      accentMuted: "#9E6B24",
      text: "#F2F4F8",
      textMuted: "#A8B3C4",
      glow: "rgba(224, 159, 62, 0.22)",
    },
  },
  {
    id: "kayseri",
    order: 2,
    name: "Kayseri",
    stationName: {
      en: "Kayseri Station",
      tr: "Kayseri Garı",
    },
    region: {
      en: "Central Anatolia",
      tr: "İç Anadolu",
    },
    stampLabel: {
      en: "KAYSERİ · ARR 00:35",
      tr: "KAYSERİ · VARIŞ 00:35",
    },
    km: 380,
    altitudeMeters: 1054,
    arrivalTime: "00:35",
    elapsedTime: "06:40",
    coordinates: { lat: 38.7312, lng: 35.4787 },
    svgPoint: { x: 508, y: 276 },
    tagline: {
      en: "Mount Erciyes rising in white silence over the midnight steppe",
      tr: "Gece yarısı bozkırında Erciyes'in beyaz silueti",
    },
    editorialTitle: {
      en: "Volcanic Shadow Under Moonlight",
      tr: "Ay Işığında Volkan Gölgesi",
    },
    editorialBody: {
      en: "Past midnight, the express cuts across the wide snowbound steppe of Central Anatolia. On the horizon, Mount Erciyes catches pale moonlight across its frozen slopes while warm tea fogs the edge of the compartment glass.",
      tr: "Gece yarısını geçerken tren İç Anadolu'nun uçsuz bucaksız kar örtüsünü yarar. Uzakta Erciyes Dağı'nın karlı konisi ay ışığıyla soluk bir kızıllığa bürünür; kompartıman camına vuran soğuk ile içerideki çay sıcaklığı arasındaki sınır keskinleşir.",
    },
    highlight: {
      en: "Midnight crossing beneath 3,917-meter Mount Erciyes",
      tr: "Gece yarısı geçişinde 3.917 metrelik Erciyes manzarası",
    },
    image: "/images/stops/kayseri.jpg",
    imageAlt: {
      en: "Moonlit winter illustration of the Eastern Express passing Mount Erciyes across snowy plains",
      tr: "Ay ışığı altında karlı bozkırda Erciyes Dağı önünde ilerleyen Doğu Ekspresi illüstrasyonu",
    },
    windowImage: "/images/windows/kayseri.jpg",
    windowImageAlt: {
      en: "Midnight view from the compartment window across the moonlit snowbound Central Anatolian steppe toward the towering volcanic peak of Mount Erciyes",
      tr: "Kompartıman penceresinden gece yarısı ay ışığı altındaki karlı İç Anadolu bozkırı ve ufukta yükselen Erciyes Dağı zirvesine bakış",
    },
    palette: {
      bg: "#131118",
      surface: "#1D1924",
      accent: "#D96B52",
      accentMuted: "#8F4332",
      text: "#F5F1F3",
      textMuted: "#B5ABB8",
      glow: "rgba(217, 107, 82, 0.22)",
    },
  },
  {
    id: "sivas",
    order: 3,
    name: "Sivas",
    stationName: {
      en: "Sivas Station",
      tr: "Sivas Garı",
    },
    region: {
      en: "Upper Kızılırmak",
      tr: "Yukarı Kızılırmak",
    },
    stampLabel: {
      en: "SİVAS · ARR 04:20",
      tr: "SİVAS · VARIŞ 04:20",
    },
    km: 602,
    altitudeMeters: 1285,
    arrivalTime: "04:20",
    elapsedTime: "10:25",
    coordinates: { lat: 39.7477, lng: 37.0179 },
    svgPoint: { x: 581, y: 217 },
    tagline: {
      en: "Stone bridges and Seljuk silhouettes in predawn frost",
      tr: "Şafak öncesi ayazında taş köprüler ve Selçuklu izleri",
    },
    editorialTitle: {
      en: "Blue Dawn Over the Kızılırmak",
      tr: "Kızılırmak Üzerinde Mavi Şafak",
    },
    editorialBody: {
      en: "Before sunrise, the plateau air turns sharp and low mist settles over the steel rails. As the train crosses the arched stone bridge above the half-frozen Kızılırmak, the snow-dusted twin minarets of Sivas emerge faintly through the haze.",
      tr: "Sabaha karşı hava iyice sertleşir ve yayla sisi rayların üzerine çöker. Tren yarı donmuş Kızılırmak'ı aşan kemerli taş köprüden geçerken uzakta Çifte Minareli Medrese'nin karla örtülü minareleri pusun içinden seçilir.",
    },
    highlight: {
      en: "Predawn arched stone bridge crossing in high-plateau frost",
      tr: "Yüksek yayla soğuğunda şafak öncesi demiryolu köprüsü geçişi",
    },
    image: "/images/stops/sivas.jpg",
    imageAlt: {
      en: "Predawn winter illustration of the Eastern Express crossing a stone bridge over the Kızılırmak in Sivas",
      tr: "Şafak öncesi soğukta Kızılırmak üzerindeki taş köprüden geçen Doğu Ekspresi illüstrasyonu",
    },
    windowImage: "/images/windows/sivas.jpg",
    windowImageAlt: {
      en: "Predawn view from the compartment window over the misty high plateau valley, half-frozen Kızılırmak river, arched stone bridge, and distant snow-dusted Seljuk twin minarets",
      tr: "Kompartıman penceresinden şafak öncesi sisli yayla vadisi, yarı donmuş Kızılırmak, kemerli taş köprü ve uzaktaki karlı Selçuklu çifte minarelerine bakış",
    },
    palette: {
      bg: "#0C161D",
      surface: "#13232E",
      accent: "#6EC1D6",
      accentMuted: "#3E7E8F",
      text: "#EDF5F8",
      textMuted: "#9AB5C2",
      glow: "rgba(110, 193, 214, 0.22)",
    },
  },
  {
    id: "erzincan",
    order: 4,
    name: "Erzincan",
    stationName: {
      en: "Erzincan Station",
      tr: "Erzincan Garı",
    },
    region: {
      en: "Eastern Anatolia",
      tr: "Doğu Anadolu",
    },
    stampLabel: {
      en: "ERZİNCAN · ARR 09:15",
      tr: "ERZİNCAN · VARIŞ 09:15",
    },
    km: 848,
    altitudeMeters: 1185,
    arrivalTime: "09:15",
    elapsedTime: "15:20",
    coordinates: { lat: 39.75, lng: 39.5 },
    svgPoint: { x: 699, y: 217 },
    tagline: {
      en: "Curving tracks racing the icy river through Karasu Canyon",
      tr: "Karasu Kanyonu'nda nehirle yarışan kıvrımlı raylar",
    },
    editorialTitle: {
      en: "Through the Winter Gorge of the Euphrates",
      tr: "Fırat'ın Kış Geçidinde",
    },
    editorialBody: {
      en: "When morning sunlight strikes the canyon walls, the route enters its most dramatic stretch. The tracks hug the jade, ice-rimmed Karasu River, winding past sheer cliffs and snow-laden pines carved into the upper Euphrates valley.",
      tr: "Sabah güneşi kanyon duvarlarına vurduğunda yolculuğun en dramatik bölümü başlar. Raylar, yeşim rengi buzlu Karasu Nehri'nin kıyısını izleyerek sarp kayalıkların ve kar yüklü çamların arasından kıvrıla kıvrıla ilerler.",
    },
    highlight: {
      en: "Sweeping canyon rail line along the Karasu (Upper Euphrates)",
      tr: "Karasu (Fırat) Kanyonu boyunca uzanan virajlı demiryolu hattı",
    },
    image: "/images/stops/erzincan.jpg",
    imageAlt: {
      en: "Winter illustration of the Eastern Express curving beside the icy Karasu River in Erzincan canyon",
      tr: "Karlı Karasu Kanyonu ve buzlu nehir kıyısından kıvrılarak geçen Doğu Ekspresi illüstrasyonu",
    },
    windowImage: "/images/windows/erzincan.jpg",
    windowImageAlt: {
      en: "Crisp morning view from the compartment window onto sunlit snow-laden cliffs, frosted pines, and the winding jade-green ice-rimmed Karasu River canyon",
      tr: "Kompartıman penceresinden sabah güneşinin vurduğu karlı kanyon kayalıkları, kırağılı çamlar ve buz kıyılı yeşim rengi Karasu Nehri'ne bakış",
    },
    palette: {
      bg: "#0E1816",
      surface: "#162622",
      accent: "#7DB89B",
      accentMuted: "#4A7A63",
      text: "#EFF6F3",
      textMuted: "#9DB8AE",
      glow: "rgba(125, 184, 155, 0.22)",
    },
  },
  {
    id: "erzurum",
    order: 5,
    name: "Erzurum",
    stationName: {
      en: "Erzurum Station",
      tr: "Erzurum Garı",
    },
    region: {
      en: "Eastern Anatolia",
      tr: "Doğu Anadolu",
    },
    stampLabel: {
      en: "ERZURUM · ARR 13:45",
      tr: "ERZURUM · VARIŞ 13:45",
    },
    km: 1063,
    altitudeMeters: 1890,
    arrivalTime: "13:45",
    elapsedTime: "19:50",
    coordinates: { lat: 39.9043, lng: 41.2679 },
    svgPoint: { x: 783, y: 207 },
    tagline: {
      en: "Crisp winter sun at the summit beneath Palandöken",
      tr: "Hattın zirvesinde berrak kış güneşi ve Palandöken",
    },
    editorialTitle: {
      en: "High Plateau Near Two Thousand Meters",
      tr: "İki Bin Metreye Yaklaşan Yayla",
    },
    editorialBody: {
      en: "At midday the express climbs to the highest major city along the line. Beneath the white ridges of Palandöken, clear mountain light sparks across fresh snow crystals while a brief platform stop fills the air with crisp highland cold.",
      tr: "Öğle saatlerinde tren rotanın en yüksek eşiğine tırmanır. Palandöken'in beyaz etekleri gökyüzüyle birleşirken keskin yayla güneşi kar kristallerini parlatır; istasyonda kısa bir mola soğuk havayı ciğerlere doldurur.",
    },
    highlight: {
      en: "Highest major stop along the route at 1,890 meters elevation",
      tr: "1.890 metre rakımla yolculuğun en yüksek büyük şehir durağı",
    },
    image: "/images/stops/erzurum.jpg",
    imageAlt: {
      en: "Bright winter illustration of the Eastern Express crossing the snowy Erzurum plateau below Palandöken",
      tr: "Palandöken Dağları önünde karlı Erzurum platosunda ilerleyen Doğu Ekspresi illüstrasyonu",
    },
    windowImage: "/images/windows/erzurum.jpg",
    windowImageAlt: {
      en: "Bright midday highland view from the compartment window across sweeping white snowfields and Seljuk stone domes toward the sunlit ridges of Palandöken Mountain",
      tr: "Kompartıman penceresinden öğle güneşinde uzanan bembeyaz kar düzlükleri, Selçuklu taş kubbeleri ve Palandöken Dağı sırtlarına bakış",
    },
    palette: {
      bg: "#111520",
      surface: "#1B2233",
      accent: "#E28454",
      accentMuted: "#995331",
      text: "#F1F4FA",
      textMuted: "#A4AFC7",
      glow: "rgba(226, 132, 84, 0.22)",
    },
  },
  {
    id: "kars",
    order: 6,
    name: "Kars",
    stationName: {
      en: "Kars Terminus",
      tr: "Kars Garı",
    },
    region: {
      en: "Eastern Frontier",
      tr: "Serhat",
    },
    stampLabel: {
      en: "KARS GAR · ARR 18:30",
      tr: "KARS GAR · VARIŞ 18:30",
    },
    km: 1310,
    altitudeMeters: 1768,
    arrivalTime: "18:30",
    elapsedTime: "24:35",
    coordinates: { lat: 40.6013, lng: 43.0975 },
    svgPoint: { x: 870, y: 163 },
    tagline: {
      en: "Crimson station lanterns against snowbound basalt stone",
      tr: "Bazalt taş sokaklarda kızıl fenerlerle son durak",
    },
    editorialTitle: {
      en: "Arrival at the Snowbound Frontier City",
      tr: "Kar Altındaki Serhat Şehrine Varış",
    },
    editorialBody: {
      en: "At dusk, cold air drifts down from the ridge of Kars Castle into the crimson glow of station lamps. Nineteenth-century dark basalt facades stand quiet under deep winter snow as the 1,310-kilometer journey reaches its eastern terminus.",
      tr: "Alacakaranlıkta Kars Kalesi'nin sırtından aşağı süzülen soğuk, yerini istasyon lambalarının sıcak kızıllığına bırakır. Baltık üslubu siyah bazalt yapılar derin kar altında sessizce beklerken 1.310 kilometrelik kış masalı burada tamamlanır.",
    },
    highlight: {
      en: "19th-century basalt stone architecture beneath Kars Castle",
      tr: "Kars Kalesi silueti altında 19. yüzyıl bazalt taş mimarisi ve varış",
    },
    image: "/images/stops/kars.jpg",
    imageAlt: {
      en: "Dusk winter illustration of the Eastern Express arriving at Kars Station beneath Kars Castle",
      tr: "Alacakaranlıkta karlı Kars Garı ve Kars Kalesi siluetine varan Doğu Ekspresi illüstrasyonu",
    },
    windowImage: "/images/windows/kars.jpg",
    windowImageAlt: {
      en: "Winter dusk view from the compartment window onto snowbound 19th-century dark basalt stone facades lit by crimson-amber lanterns beneath Kars Castle on the ridge",
      tr: "Kompartıman penceresinden kış alacakaranlığında kızıl fenerlerle aydınlanan 19. yüzyıl siyah bazalt taş yapılar ve sırtta yükselen Kars Kalesi'ne bakış",
    },
    palette: {
      bg: "#171014",
      surface: "#24191F",
      accent: "#D65A62",
      accentMuted: "#8C363C",
      text: "#F8F2F3",
      textMuted: "#C2AAB0",
      glow: "rgba(214, 90, 98, 0.24)",
    },
  },
] as const;

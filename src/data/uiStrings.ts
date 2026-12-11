export type Language = "en" | "tr";

export type InterludeSegmentKey =
  | "ankara-kayseri"
  | "kayseri-sivas"
  | "sivas-erzincan"
  | "erzincan-erzurum"
  | "erzurum-kars";

export interface LocalizedText {
  en: string;
  tr: string;
}

export interface UiStrings {
  pageTitle: string;
  a11y: {
    skipToRoute: string;
    stationAnnouncement: string;
    languageChangedAnnouncement: string;
    snowEnabledAnnouncement: string;
    snowDisabledAnnouncement: string;
    soundEnabledAnnouncement: string;
    soundDisabledAnnouncement: string;
    keyboardNavHint: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    routeSummary: string;
    controlsLabel: string;
    arrowNavHint: string;
    stationNavHint: string;
    scrollCue: string;
    departureCode: string;
    arrivalCode: string;
    departWithSound: string;
    soundReadyBadge: string;
    platformTag: string;
  };
  languageSwitcher: {
    ariaLabel: string;
    englishLabel: string;
    turkishLabel: string;
    switchToEnglish: string;
    switchToTurkish: string;
  };
  atmosphere: {
    controlsLabel: string;
    snowOn: string;
    snowOff: string;
    toggleSnowLabel: string;
    soundOn: string;
    soundOff: string;
    toggleSoundLabel: string;
  };
  map: {
    panelLabel: string;
    corridorTitle: string;
    activeStopLabel: string;
    clickToJumpHint: string;
    seaBlack: string;
    seaMed: string;
    originTag: string;
    terminusTag: string;
    elevationUnit: string;
    distanceUnit: string;
    landmarkErciyes: string;
    landmarkKizilirmak: string;
    landmarkKarasu: string;
    landmarkPalandoken: string;
  };
  mobileHud: {
    openMap: string;
    closeMap: string;
    mapSheetTitle: string;
    hudLabel: string;
  };
  telemetry: {
    distance: string;
    elevation: string;
    temperature: string;
    stop: string;
    clock: string;
    profileTitle: string;
    peakLabel: string;
    progressLabel: string;
    phases: {
      dusk: string;
      night: string;
      dawn: string;
      morning: string;
      midday: string;
    };
  };
  postcard: {
    stopPrefix: string;
    distance: string;
    elevation: string;
    arrival: string;
    departure: string;
    elapsed: string;
    coordinates: string;
    routeHighlight: string;
    translateToTurkish: string;
    showOriginal: string;
    showingTurkish: string;
    showingOriginal: string;
    expandWindow: string;
    closeWindow: string;
    windowCaptionPrefix: string;
    wipeFrostHint: string;
    clearFrostAction: string;
    refogFrostAction: string;
    resetView: string;
    lampOn: string;
    lampOff: string;
    toggleLampLabel: string;
    modeLook: string;
    modeWipe: string;
    interactionModeLabel: string;
    desktopControlsHint: string;
    mobileControlsHint: string;
    loadingCabin: string;
  };
  interlude: {
    climbLabel: string;
    descentLabel: string;
    tunnelBadge: string;
    segments: Record<InterludeSegmentKey, string>;
  };
  passport: {
    eyebrow: string;
    title: string;
    subtitle: string;
    lineCode: string;
    passengerClass: string;
    stampedCount: string;
    stampedLabel: string;
    unvisitedLabel: string;
    exportTicket: string;
    exportingTicket: string;
    exportSuccess: string;
    ticketFilename: string;
    ticketHeader: string;
    ticketSubheader: string;
    ticketRoute: string;
    ticketMetrics: string;
    ticketFooterNote: string;
    jumpToStation: string;
    previewLabel: string;
    completedSeal: string;
    inProgressSeal: string;
    stubLabel: string;
    seatLabel: string;
  };
  footer: {
    terminusReached: string;
    summaryLine: string;
    backToDeparture: string;
  };
}

export const UI_STRINGS: Record<Language, UiStrings> = {
  en: {
    pageTitle: "Eastern Express: Winter Rail Journey from Ankara to Kars",
    a11y: {
      skipToRoute: "Skip to route",
      stationAnnouncement: "Active station",
      languageChangedAnnouncement: "Interface language switched to English",
      snowEnabledAnnouncement: "Winter snowfall enabled",
      snowDisabledAnnouncement: "Winter snowfall paused",
      soundEnabledAnnouncement: "Winter rail ambient soundscape enabled",
      soundDisabledAnnouncement: "Winter rail ambient soundscape muted",
      keyboardNavHint: "Use J and K keys to move between stations",
    },
    hero: {
      eyebrow: "TCDD Winter Corridor · Express Line 41002",
      title: "The Eastern Express",
      subtitle:
        "From Ankara's limestone platform to the snowbound basalt streets of Kars across the winter highlands of Anatolia.",
      routeSummary: "1,310 km · 6 Stops · 26 Hours",
      controlsLabel: "How to Navigate",
      arrowNavHint: "Up / Down arrows to glide smoothly along the route",
      stationNavHint: "J / K shortcuts to jump to the next or previous station",
      scrollCue: "Scroll to depart",
      departureCode: "ANK",
      arrivalCode: "KRS",
      departWithSound: "Depart with sound",
      soundReadyBadge: "Audio active",
      platformTag: "PLATFORM 1 · DEP 17:55",
    },
    languageSwitcher: {
      ariaLabel: "Global language switcher",
      englishLabel: "EN",
      turkishLabel: "TR",
      switchToEnglish: "Switch interface to English",
      switchToTurkish: "Arayüzü Türkçeye çevir",
    },
    atmosphere: {
      controlsLabel: "Atmosphere controls",
      snowOn: "Snow On",
      snowOff: "Snow Off",
      toggleSnowLabel: "Toggle winter snow layer",
      soundOn: "Sound On",
      soundOff: "Sound Off",
      toggleSoundLabel: "Toggle winter rail ambient soundscape",
    },
    map: {
      panelLabel: "Anatolian Rail Corridor",
      corridorTitle: "Ankara to Kars",
      activeStopLabel: "Current Station",
      clickToJumpHint: "Select any station marker to jump · J / K keys",
      seaBlack: "BLACK SEA",
      seaMed: "MEDITERRANEAN",
      originTag: "ORIGIN",
      terminusTag: "TERMINUS",
      elevationUnit: "m",
      distanceUnit: "km",
      landmarkErciyes: "Mt. Erciyes 3,917 m",
      landmarkKizilirmak: "Kızılırmak",
      landmarkKarasu: "Karasu Gorge",
      landmarkPalandoken: "Palandöken 3,176 m",
    },
    mobileHud: {
      openMap: "Map",
      closeMap: "Close",
      mapSheetTitle: "Anatolian Route Map",
      hudLabel: "Journey telemetry bar",
    },
    telemetry: {
      distance: "Distance",
      elevation: "Elevation",
      temperature: "Outside",
      stop: "Stop",
      clock: "Winter Clock",
      profileTitle: "Elevation Profile",
      peakLabel: "Peak 1,890 m",
      progressLabel: "Route",
      phases: {
        dusk: "Dusk",
        night: "Night",
        dawn: "Dawn",
        morning: "Morning",
        midday: "Highland Sun",
      },
    },
    postcard: {
      stopPrefix: "Stop",
      distance: "Distance",
      elevation: "Elevation",
      arrival: "Arrival",
      departure: "Departure",
      elapsed: "Elapsed",
      coordinates: "Coordinates",
      routeHighlight: "Line Note",
      translateToTurkish: "Türkçeye Çevir",
      showOriginal: "Show Original",
      showingTurkish: "TR",
      showingOriginal: "EN",
      expandWindow: "Look out window",
      closeWindow: "Close window",
      windowCaptionPrefix: "Compartment View",
      wipeFrostHint: "Sweep glass to wipe away frost",
      clearFrostAction: "Clear glass",
      refogFrostAction: "Re-frost",
      resetView: "Reset view",
      lampOn: "Lamp On",
      lampOff: "Lamp Off",
      toggleLampLabel: "Toggle cabin reading lamp",
      modeLook: "Look",
      modeWipe: "Wipe",
      interactionModeLabel: "Switch between looking around and wiping frost",
      desktopControlsHint:
        "Drag to look around · Sweep glass to wipe frost · Click lamp",
      mobileControlsHint:
        "Drag to look around · Switch to Wipe for frosted glass",
      loadingCabin: "Entering sleeper compartment…",
    },
    interlude: {
      climbLabel: "climb",
      descentLabel: "descent",
      tunnelBadge: "MOUNTAIN TUNNEL · KARASU APPROACH",
      segments: {
        "ankara-kayseri":
          "Dusk lanterns fade behind the Anatolian steppe toward Mt. Erciyes.",
        "kayseri-sivas":
          "Midnight iron rings across frozen river bends beneath deep highland stars.",
        "sivas-erzincan":
          "Through dark stone tunnels into the sunlit winter canyons of the Karasu.",
        "erzincan-erzurum":
          "A steep frost-rimmed climb onto the icy roof of the eastern plateau.",
        "erzurum-kars":
          "Gliding across blinding white snowfields toward Kars’s basalt terminus.",
      },
    },
    passport: {
      eyebrow: "Commemorative Boarding Pass · Kars Terminus",
      title: "Eastern Express Winter Passport",
      subtitle:
        "Every station stamped along the 1,310 km winter crossing from Central Anatolia to the eastern frontier.",
      lineCode: "TCDD 41002 · SLEEPER CAR",
      passengerClass: "WINTER EDITION",
      stampedCount: "Stations Stamped",
      stampedLabel: "Stamped",
      unvisitedLabel: "Unvisited",
      exportTicket: "Export Commemorative Ticket",
      exportingTicket: "Preparing Ticket…",
      exportSuccess: "Ticket Downloaded",
      ticketFilename: "eastern-express-ticket-en.png",
      ticketHeader: "THE EASTERN EXPRESS · WINTER BOARDING PASS",
      ticketSubheader: "TCDD EXPRESS LINE 41002 · ANKARA TO KARS",
      ticketRoute: "ANKARA (850 m) → KAYSERİ → SİVAS → ERZİNCAN → ERZURUM (1,890 m) → KARS (1,768 m)",
      ticketMetrics: "1,310 KM · 6 STATIONS · 26 HOURS · PEAK 1,890 M",
      ticketFooterNote: "Issued at Kars Terminus · Anatolian Winter Corridor",
      jumpToStation: "Jump to station",
      previewLabel: "Interactive Boarding Pass",
      completedSeal: "JOURNEY COMPLETE · 6/6 VERIFIED",
      inProgressSeal: "IN TRANSIT",
      stubLabel: "CONDUCTOR STUB",
      seatLabel: "CAR 04 · BERTH 12",
    },
    footer: {
      terminusReached: "End of the Line · Kars Terminus",
      summaryLine: "1,310 km across six winter stations of Anatolia.",
      backToDeparture: "Return to Ankara",
    },
  },
  tr: {
    pageTitle: "Doğu Ekspresi: Ankara'dan Kars'a Kış Yolculuğu",
    a11y: {
      skipToRoute: "Rotaya geç",
      stationAnnouncement: "Aktif istasyon",
      languageChangedAnnouncement: "Arayüz dili Türkçe olarak değiştirildi",
      snowEnabledAnnouncement: "Kış kar yağışı açıldı",
      snowDisabledAnnouncement: "Kış kar yağışı kapatıldı",
      soundEnabledAnnouncement: "Kış treni ortam sesi açıldı",
      soundDisabledAnnouncement: "Kış treni ortam sesi kapatıldı",
      keyboardNavHint: "İstasyonlar arasında geçmek için J ve K tuşlarını kullanın",
    },
    hero: {
      eyebrow: "TCDD Kış Hattı · Doğu Ekspresi 41002",
      title: "Doğu Ekspresi",
      subtitle:
        "Ankara'nın tarihi peronundan Kars'ın kar altındaki bazalt sokaklarına uzanan Anadolu kış demiryolu yolculuğu.",
      routeSummary: "1.310 km · 6 Durak · 26 Saat",
      controlsLabel: "Nasıl Gezinilir",
      arrowNavHint:
        "Rota boyunca yumuşakça ilerlemek için Yukarı / Aşağı ok tuşları",
      stationNavHint:
        "Sonraki veya önceki istasyona geçmek için J / K kısayolları",
      scrollCue: "Yolculuğa başla",
      departureCode: "ANK",
      arrivalCode: "KRS",
      departWithSound: "Sesli yolculuğa başla",
      soundReadyBadge: "Ses aktif",
      platformTag: "PERON 1 · HAREKET 17:55",
    },
    languageSwitcher: {
      ariaLabel: "Genel dil seçici",
      englishLabel: "EN",
      turkishLabel: "TR",
      switchToEnglish: "Switch interface to English",
      switchToTurkish: "Arayüzü Türkçeye çevir",
    },
    atmosphere: {
      controlsLabel: "Atmosfer kontrolleri",
      snowOn: "Kar Açık",
      snowOff: "Kar Kapalı",
      toggleSnowLabel: "Kar yağışı katmanını aç veya kapat",
      soundOn: "Ses Açık",
      soundOff: "Ses Kapalı",
      toggleSoundLabel: "Kış treni ortam sesini aç veya kapat",
    },
    map: {
      panelLabel: "Anadolu Demiryolu Hattı",
      corridorTitle: "Ankara'dan Kars'a",
      activeStopLabel: "Aktif İstasyon",
      clickToJumpHint: "İstasyonlara tıklayın · J / K tuşları",
      seaBlack: "KARADENİZ",
      seaMed: "AKDENİZ",
      originTag: "HAREKET",
      terminusTag: "SON DURAK",
      elevationUnit: "m",
      distanceUnit: "km",
      landmarkErciyes: "Erciyes 3.917 m",
      landmarkKizilirmak: "Kızılırmak",
      landmarkKarasu: "Karasu Kanyonu",
      landmarkPalandoken: "Palandöken 3.176 m",
    },
    mobileHud: {
      openMap: "Harita",
      closeMap: "Kapat",
      mapSheetTitle: "Anadolu Rota Haritası",
      hudLabel: "Yolculuk telemetri çubuğu",
    },
    telemetry: {
      distance: "Mesafe",
      elevation: "Rakım",
      temperature: "Dış Sıcaklık",
      stop: "Durak",
      clock: "Yolculuk Saati",
      profileTitle: "Rakım Profili",
      peakLabel: "Zirve 1.890 m",
      progressLabel: "Rota",
      phases: {
        dusk: "Alacakaranlık",
        night: "Gece",
        dawn: "Şafak",
        morning: "Sabah",
        midday: "Yayla Güneşi",
      },
    },
    postcard: {
      stopPrefix: "Durak",
      distance: "Mesafe",
      elevation: "Rakım",
      arrival: "Varış",
      departure: "Hareket",
      elapsed: "Süre",
      coordinates: "Koordinat",
      routeHighlight: "Hat Notu",
      translateToTurkish: "Türkçeye Çevir",
      showOriginal: "Show Original",
      showingTurkish: "TR",
      showingOriginal: "EN",
      expandWindow: "Pencereden bak",
      closeWindow: "Pencereyi kapat",
      windowCaptionPrefix: "Kompartıman Penceresi",
      wipeFrostHint: "Camdaki buğuyu silmek için sürükleyin",
      clearFrostAction: "Camı temizle",
      refogFrostAction: "Buğulandır",
      resetView: "Bakışı sıfırla",
      lampOn: "Lamba Açık",
      lampOff: "Lamba Kapalı",
      toggleLampLabel: "Kompartıman okuma lambasını aç veya kapat",
      modeLook: "Etrafa bak",
      modeWipe: "Camı sil",
      interactionModeLabel: "Etrafa bakma ve camı silme modu arasında geçiş yap",
      desktopControlsHint:
        "Etrafa bakmak için sürükleyin · Camı silin · Lambaya tıklayın",
      mobileControlsHint:
        "Etrafa bakmak için sürükleyin · Camı silmek için mod değiştirin",
      loadingCabin: "Yataklı kompartımana giriliyor…",
    },
    interlude: {
      climbLabel: "tırmanış",
      descentLabel: "iniş",
      tunnelBadge: "DAĞ TÜNELİ · KARASU GEÇİDİ",
      segments: {
        "ankara-kayseri":
          "Akşam fenerleri İç Anadolu bozkırında Erciyes’e doğru geride kalır.",
        "kayseri-sivas":
          "Gece yarısı rayları, yayla yıldızlarının altında donmuş ırmak kıvrımlarını aşar.",
        "sivas-erzincan":
          "Karanlık taş tünellerden geçip Karasu’nun güneşli kış kanyonlarına çıkılır.",
        "erzincan-erzurum":
          "Doğu platosunun buz tutmuş zirvesine doğru kırağılı dik bir tırmanış.",
        "erzurum-kars":
          "Göz kamaştıran kar ovalarından süzülerek Kars’ın bazalt garına varılır.",
      },
    },
    passport: {
      eyebrow: "Hatıra Biniş Kartı · Kars Garı",
      title: "Doğu Ekspresi Kış Pasaportu",
      subtitle:
        "İç Anadolu'dan serhat şehrine uzanan 1.310 kilometrelik kış geçişinde mühürlenen istasyonlar.",
      lineCode: "TCDD 41002 · YATAKLI VAGON",
      passengerClass: "KIŞ ÖZEL",
      stampedCount: "Mühürlenen Durak",
      stampedLabel: "Mühürlü",
      unvisitedLabel: "Uğranmadı",
      exportTicket: "Hatıra Biletini İndir",
      exportingTicket: "Bilet Hazırlanıyor…",
      exportSuccess: "Bilet İndirildi",
      ticketFilename: "dogu-ekspresi-bileti-tr.png",
      ticketHeader: "DOĞU EKSPRESİ · KIŞ HATIRA BİLETİ",
      ticketSubheader: "TCDD EKSPRES HATTI 41002 · ANKARA - KARS",
      ticketRoute: "ANKARA (850 m) → KAYSERİ → SİVAS → ERZİNCAN → ERZURUM (1.890 m) → KARS (1.768 m)",
      ticketMetrics: "1.310 KM · 6 İSTASYON · 26 SAAT · ZİRVE 1.890 M",
      ticketFooterNote: "Kars Garı Varış Hatırası · Anadolu Kış Koridoru",
      jumpToStation: "İstasyona git",
      previewLabel: "Etkileşimli Biniş Kartı",
      completedSeal: "YOLCULUK TAMAMLANDI · 6/6 ONAYLI",
      inProgressSeal: "YOLCULUK SÜRÜYOR",
      stubLabel: "KONDÜKTÖR KOÇANI",
      seatLabel: "VAGON 04 · KOMP. 12",
    },
    footer: {
      terminusReached: "Hattın Sonu · Kars Garı",
      summaryLine: "Anadolu'nun altı kış istasyonundan geçen 1.310 kilometrelik rota.",
      backToDeparture: "Ankara'ya dön",
    },
  },
};

export function formatLocaleNumber(value: number, lang: Language): string {
  return value.toLocaleString(lang === "tr" ? "tr-TR" : "en-US");
}

export function formatCoordinates(lat: number, lng: number): string {
  return `${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`;
}

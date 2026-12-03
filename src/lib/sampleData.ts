import type { SponsorAccount } from "./types";

export const SAMPLE_SPONSORS: SponsorAccount[] = [
  { id: "sp-1", handle: "toko.utama", fileName: "followers_toko_utama.json", followerCount: 14 },
  { id: "sp-2", handle: "partner.kopi", fileName: "followers_partner_kopi.json", followerCount: 12 },
  { id: "sp-3", handle: "studio.kreatif", fileName: "followers_studio.json", followerCount: 13 },
  { id: "sp-4", handle: "bali.lifestyle", fileName: "followers_bali.json", followerCount: 11 },
  { id: "sp-5", handle: "komunitas.id", fileName: undefined, followerCount: 0 },
];

export const SAMPLE_COMMENTS_TEXT = `rina_kartika: Bismillah semoga rezeki! @dina.ayu @sari_w @budi.s @agus_p @tina.m
rina_kartika: Ikutan lagi ya min! @dina.ayu @sari_w
dimas.pratama: Mau banget min @fajar_k @rizky.a @hendra_p @wahyu.d @yoga_s
nadia_putri: Yuk ikutan guys @citra.l @maya_k @intan.s @dewi_r @putri.a
andi_wijaya: Semoga menang @eko_p @tono_s @joko.w
siti_rahma: Bismillah @siti_rahma @ani.k @bela_s @cici.m @dodo_p
farhan.id: Keren banget giveawaynya! @galih_r @ilham.s @kevin_p @lukman.a @miko_d
farhan.id: Udah follow semua akun ya min!
clara.v: Ikutan ah @nina.k @olivia_s @patricia.m @queen_a @rachel.d
bagus_setiawan: Gas terus @anton.p @anton.p @anton.p @bambang.s @cahyo.d
dewi.lestari: Semoga beruntung @fitri_a @gita.s @hana_m @indah.p @jessica_k
rehan_akbar: Bismillah menang @kiki.r @lala_s @momo.p @nono_d @opik.a
tasya_amalia: Ikutaaan @pita.k @qori_s @rara.m @sasa_d @tata.p
yusuf.h: Semoga dapet @umar.a @vino_s @wawan.d @xena_p @yanti.k
wulan_sari: Udah done semua syarat @zaki.a @arif_s @bayu.p @candra_m @doni.k`;

export const SAMPLE_FOLLOWER_SETS: Record<string, Set<string>> = {
  "sp-1": new Set([
    "rina_kartika",
    "dimas.pratama",
    "nadia_putri",
    "andi_wijaya",
    "siti_rahma",
    "farhan.id",
    "clara.v",
    "bagus_setiawan",
    "dewi.lestari",
    "rehan_akbar",
    "tasya_amalia",
    "yusuf.h",
    "wulan_sari",
    "akun_lain_1",
  ]),
  "sp-2": new Set([
    "rina_kartika",
    "dimas.pratama",
    "nadia_putri",
    "farhan.id",
    "clara.v",
    "dewi.lestari",
    "rehan_akbar",
    "tasya_amalia",
    "yusuf.h",
    "wulan_sari",
    "andi_wijaya",
    "akun_lain_2",
  ]),
  "sp-3": new Set([
    "rina_kartika",
    "dimas.pratama",
    "nadia_putri",
    "farhan.id",
    "clara.v",
    "dewi.lestari",
    "tasya_amalia",
    "yusuf.h",
    "wulan_sari",
    "siti_rahma",
    "bagus_setiawan",
    "akun_lain_3",
    "akun_lain_4",
  ]),
  "sp-4": new Set([
    "rina_kartika",
    "dimas.pratama",
    "nadia_putri",
    "farhan.id",
    "dewi.lestari",
    "tasya_amalia",
    "wulan_sari",
    "rehan_akbar",
    "andi_wijaya",
    "bagus_setiawan",
    "akun_lain_5",
  ]),
  // sp-5 intentionally left empty so user can see hybrid auto + manual checklist mode!
};

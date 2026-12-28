// Site settings shared by every page. Only public values belong here:
// never put a Supabase service_role or sb_secret_ key in this folder.
const CONFIG = {
  // The event, in Lagos time (+01:00). Every page reads these two lines.
  eventStart: '2026-12-26T00:00:00+01:00',
  eventEnd: '2026-12-29T00:00:00+01:00',   // the morning after the last day
  supabaseUrl: 'https://tyfnbookxyhiqjnrmofg.supabase.co',
  supabaseKey: 'sb_publishable_fEc4bne_5UYvjUluAHECCw_8asyHars',
  celebrationsTable: 'celebrations',      // the table your Celebrations admin screen writes to
  registerUrl: '/register.html',
  whatsappGroup: 'https://chat.whatsapp.com/InQrB0QC87s1IpndnlARFm?s=cl&p=a&mlu=4&ilr=4&iam=2',
  // Android downloads: paste your three GitHub links here. Leave a url empty to hide that button.
  androidApk: {
    arm64: { url: 'https://github.com/omargbems/church-app-downloads/releases/latest/download/church-app-arm64.apk', size: 'about 24.7 MB' },    // most phones (64-bit)
    arm32: { url: 'https://github.com/omargbems/church-app-downloads/releases/latest/download/church-app-32bit.apk', size: 'about 22.1 MB' },    // older and entry-level phones (32-bit)
    both:  { url: 'https://github.com/omargbems/church-app-downloads/releases/latest/download/church-app-universal.apk', size: 'about 43.2 MB' }, // works on both
  },
  // Old single link. Only used while the three links above are empty.
  androidApkUrl: '',   // old single link, no longer needed
  webAppUrl: 'https://operationpush2026.netlify.app',
  mapUrl: "https://www.google.com/maps/place/7%C2%B019'16.9%22N+3%C2%B058'02.5%22E/@7.3213717,3.96737,15z/data=!4m4!3m3!8m2!3d7.3213717!4d3.96737?force=pwa&source=mlapk&g_ep=Eg1tbF8yMDI2MTAyN18wIOC7DCoASAJQAQ%3D%3D",                             // paste a Google Maps link to the auditorium
  socials: [                              // paste the links you have, leave the rest empty
    { name: 'YouTube', url: 'https://www.youtube.com/@temioseseworldwide' },
    { name: 'Facebook', url: 'https://www.facebook.com/mvgc.temiosese.2025' },
    { name: 'Email', url: 'mailto:temiosesemvgc@gmail.com' },
  ],
  phones: ['+2347053716567', '+2349058531443', '+2348169617998'],
  countMembers: false,                    // true = also add app members (needs the public_member_count SQL)
  // Registration page
  appUrl: 'https://mvgctemiosese.netlify.app',   // "Get the app" button; '' hides it
  registrationClosesText: '',   // e.g. 'Registration closes December 18.' ; '' hides the line
};
// Fanfara — the notification styles and their categories, shared by settings.html and home.html.
// [key, display name]. Keys are what Config.Style stores and what notify.html renders.
window.FAN_STYLES=[['fantasy','Fantasy'],['on','Onda'],['pu','Pulsar'],['mo','Mosaico'],['nu','Numero'],['ca','Carica'],['co','Coriandoli'],['ne','Nebula'],['tt','Tratto'],['pg','Piega'],['ob','Orbita'],['araldica','Araldica'],['trionfo','Trionfo'],['germoglio','Germoglio'],['drago','Drago'],['generazioni','Generazioni'],['consoleblu','Console Blu'],['consoleverde','Console Verde'],['upgrade','Upgrade'],['scrigno','Scrigno'],['alchimia','Alchimia']];
// 0.8.0: the «3D Cinematici» styles are short videos (one per rarity) and always last 6 seconds.
window.FAN_3D=['araldica','trionfo','germoglio','drago','generazioni','consoleblu','consoleverde','upgrade','scrigno','alchimia'];
// Categories shown as big boxes. `rep` is the style previewed on the box; Base spans two columns.
window.FAN_CATS=[
  {id:'cine',      name:'3D Cinematici', names:{it:'3D Cinematici',en:'3D Cinematics',fr:'Cinématiques 3D',de:'3D-Cinematics',es:'Cinemáticas 3D'}, c:'#ff9f45', rep:'araldica', isNew:true, list:['araldica','trionfo','germoglio','drago','generazioni','consoleblu','consoleverde','upgrade','scrigno','alchimia']},
  {id:'base',      name:'Base',        c:'#F5C242', rep:'fantasy', list:['fantasy','on','pu','mo','nu','ca','co','ne','tt','pg','ob']},
];

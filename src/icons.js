const paths={
 album:'M3.5 3.5h6v6h-6z M14.5 3.5h6v6h-6z M3.5 14.5h6v6h-6z M14.5 14.5h6v6h-6z',
 left:'M15 5 8 12l7 7',right:'m9 5 7 7-7 7',go:'M4 12h15m-6-7 7 7-7 7',
 sound:'M4 9h4l5-5v16l-5-5H4z M16 9q3 3 0 6 M19 5q6 7 0 14',
 mute:'M4 9h4l5-5v16l-5-5H4z M17 10l5 5m0-5-5 5',
 help:'M8 8a4 4 0 1 1 6 3.46Q12 12.6 12 15m0 4v.12',
 full:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',pause:'M8 5v14M16 5v14',
 close:'m6 6 12 12M18 6 6 18',ok:'m4 13 5 5L20 6',
 game:'M3 11q1-5 5-5h8q4 0 5 5l1 6q0 4-3 2l-4-4H9l-4 4q-3 2-3-2zM6 10.5h4m-2-2v4m7-2v.1m3-2v.1',
 map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15m6-12v15',
 home:'m2 11 10-8 10 8M5 10v10h14V10m-10 10v-7h6v7',
 again:'M5 9a8 8 0 1 1 0 7M4 4v6h6',cam:'M3 8h4l2-3h6l2 3h4v12H3zM15.4 13.5a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 0 1 6.8 0',
 star:'m12 2 3.18 6.36L22 9.5l-5 5 .99 7L12 18.2 5.8 21.5l1.1-7L2 9.5l6.9-1.14z',
 flag:'M5 21V4q4-2 8 0t7 0v10q-4 2-7 0t-8 0',
 horn:'M4 10h5l10-6v16L9 14H4zM7 15l2 5m11-11q4 3 0 6', sun:'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
 light:'M6 16V10a6 6 0 1 1 12 0v6m-14 1h16v3H4zM14 8q1 0 1 3',
 shovel:'M4 3l11 11M3 7l4-4M12 17l5-5 5 5-5 5z',drop:'M12 2q-7 9-7 13a7 7 0 0 0 14 0Q19 11 12 2zM9 14q0 3 3 3',
 save:'M5 4h14v16l-7-4-7 4z',compass:'M12 2a10 10 0 1 0 .01 0M16 8l-2 6-6 2 2-6z',
}
export const icon=(name,size=23)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${name==='star'?'currentColor':'none'}" stroke="currentColor" stroke-width="${name==='pause'?4.3:2.45}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]||paths.ok}"/></svg>`
export const nut=`<svg width="25" height="26" viewBox="0 0 40 40"><g transform="rotate(28,20,20)" stroke-linecap="round"><path fill="#A05B28" d="M8 17Q7 34 20 38Q33 34 32 17Z"/><path fill="#FFC343" d="M9 18Q9 33 20 36Q30 31 30 18Z"/><path fill="none" stroke="#fff49e" stroke-width="3" d="M14 23l2 5"/><path fill="none" stroke="#7a4027" stroke-width="4" d="M19 11Q18 7 22 4"/><path fill="#74b633" d="M21 8Q27 1 34 4Q31 12 21 8"/><rect x="5" y="10" width="30" height="11" rx="5.5" fill="#8d4e29"/><path fill="none" stroke="#c78242" stroke-width="3" d="M10 14h17"/></g></svg>`
export const badge=`<svg viewBox="0 0 86 84"><g transform="rotate(20 45 41)" stroke="#1b3b3f" stroke-width="4.7" stroke-linejoin="round"><path d="M17 36Q15 65 43 78Q70 68 69 36Z" fill="#ffad30"/><path d="M42 28Q42 15 49 10" fill="none" stroke-linecap="round" stroke-width="7"/><path d="M48 16Q57 1 74 4Q67 23 48 16" fill="#98c844"/><path d="M41 20C26 11 17 15 15 4Q34-1 41 20" fill="#bde15c"/><path d="M16 42q-12-2-6-14Q17 16 40 16q26-2 35 13 5 13-7 13Z" fill="#af5e29"/><path d="m19 30 6 4m8-10 6 5m8-5 6 5m8 0 5 4" stroke="#ffae50" stroke-linecap="round" stroke-width="4"/><path d="M28 51q2 7 9 12" stroke="#ffec8b" stroke-linecap="round" stroke-width="6" fill="none"/></g></svg>`
export function carIcon(type){
 const wheels=(x)=>`<circle fill="#1e3547" cx="${x}" cy="31" r="6.1"/><circle fill="#dbebeb" cx="${x}" cy="31" r="2.9"/>`
 let a=type==='post'?`<path fill="#ed602e" d="M4 29V21l7-4 6-10h33q5 0 5 5v18H4Z"/><rect x="16" y="5" width="36" height="5" rx="2" fill="#f3b974"/><path fill="#31536b" d="M19 11h8v8H14Z"/><rect x="33" y="13" width="17" height="11" rx="1.7" fill="#fff5ce"/><path fill="none" stroke="#df4f37" d="m33 14 8.5 6 8.5-6"/>`:type==='med'?`<rect x="23" y="6" width="33" height="25" rx="3.7" fill="#fff7de"/><path fill="#f0f6f2" d="M4 30V21l7-10h14v19Z"/><path fill="#ff5146" d="M4 22h52v6H4zm33-13h5v12h-5zm-4 4h13v4H33z"/><rect x="13" y="7" width="9" height="4" rx="1.5" fill="#ed4130"/><path fill="#5097af" d="M14 13h7v7H9z"/>`:type==='police'?`<path fill="#1e4272" d="M3 30V20l10-2 8-10h17l10 10 9 2v10z"/><path fill="#71d2ee" d="M17 18l6-8h6v8zm15 0v-8h4l7 8z"/><path fill="#fff" d="M16 19h29l-3 11H18z"/><path fill="#ffb638" d="m30 20 2 3 4 1-3 2v4l-3-2-3 2v-4l-3-2 4-1Z"/><path fill="red" d="M23 8V4h6v4z"/><path fill="#167beb" d="M29 8V4h6v4z"/>`:type==='fire'?`<rect x="4" y="11" width="53" height="20" rx="3" fill="#ec4334"/><path fill="#75c4db" d="M6 14h12v8H6z"/><path fill="#ffd630" d="M4 24h52v3H4z"/><rect x="24" y="15" width="18" height="12" rx="1" fill="#bcc7ca"/><path fill="none" stroke="#566876" stroke-width="2.5" d="M15 5h41v4H15Zm8 0v5m8-5v5m8-5v5m8-5v5"/><circle cx="50" cy="19" r="5" fill="#faf1dc"/><circle cx="50" cy="19" r="2.5" fill="#ef5738"/>`:type==='dozer'?`<path fill="#ed8a13" d="M15 26V14h15V5h17l3 15h5v8z"/><path fill="#4a788f" d="M33 8h11l1 10H33z"/><rect x="29" y="3" width="20" height="4" rx="1.8" fill="#283c45"/><rect x="16" y="24" width="41" height="13" rx="6" fill="#2c4248"/><path stroke="#f4b323" stroke-width="5" d="M23 30h26M6 24l16 5"/><path d="M3 36q9-6 2-18h6l4 18Z" fill="#ffbc1a"/>`:`<path d="M48 24 37 5 26 5 14 14v11H6L19 8 26 1h15l15 22Z" fill="#eca123"/><path d="M20 25V12h13v13" fill="#427389"/><rect x="11" y="19" width="26" height="10" rx="2" fill="#ffb113"/><rect x="9" y="26" width="33" height="11" rx="5.5" fill="#2f3f4a"/><path d="M15 31h21" stroke="#ffbe3f" stroke-width="5"/><path d="M45 31q14 6 13-10l-6-3Z" fill="#e89416"/>`
 return `<svg class="caricon" viewBox="0 0 60 40" aria-hidden="true">${a}${['med','police','fire','post'].includes(type)?wheels(15)+wheels(46):''}</svg>`
}

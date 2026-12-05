/* logo.js — logo da loja em SVG (sem arquivo de imagem). Ícone: cama sob a lua, em degradê verde. */
export const logoIcone = (id = 'h') => `<svg class="logo-i" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
<defs><linearGradient id="lg-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#26a85f"/><stop offset="1" stop-color="#0d5430"/></linearGradient></defs>
<rect width="48" height="48" rx="14" fill="url(#lg-${id})"/>
<path d="M33.500 8.500a6.500 6.500 0 1 0 5 10.600 5.400 5.400 0 0 1-5-10.600z" fill="#fde68a"/>
<rect x="7.500" y="21" width="4" height="17" rx="2" fill="#fff"/>
<rect x="11" y="28" width="30" height="7" rx="3" fill="#fff"/>
<rect x="13.500" y="23" width="10" height="5.500" rx="2.700" fill="#d8f1e2"/>
<rect x="11" y="35" width="30" height="3.200" rx="1.600" fill="#b7e3c7"/>
<rect x="41" y="32" width="3.200" height="6.200" rx="1.600" fill="#fff"/>
</svg>`;
export const logoHTML = (id = 'h', mostrarSlogan = true, marca = 'Acolchões', slogan = 'Camas e colchões de fábrica') =>
  `<span class="logo-mk">${logoIcone(id)}<span class="logo-t"><b>${marca}</b>${mostrarSlogan ? `<small>${slogan}</small>` : ''}</span></span>`;

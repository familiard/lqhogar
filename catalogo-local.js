// Catálogo actualmente publicado: se usa hasta conectar LA QUEÑA CONTROL.
// No contiene costos internos ni credenciales.
export const productosLocales = [
{id:'hog-botella-powerful',name:'Botella de agua Powerful',desc:'Botella de agua Powerful. Colores sujetos a disponibilidad.',price:20000,category:'hogar',img:'assets/botellas-powerful.webp'},
{id:'hog-dispenser-jabon',name:'Dispenser de jabón',desc:'Dispenser práctico para el hogar.',price:30000,category:'bano',img:'assets/dispenser-jabon.webp'},
{id:'hog-pava-plegable',name:'Pava Eléctrica Plegable',desc:'Práctica y compacta, ideal para el hogar, oficina o viajes.',price:28900,category:'cocina',img:'assets/producto-1.webp'},
{id:'hog-cuchillos-x5',name:'Set de Cuchillos de Acero x5',desc:'Set completo de 5 cuchillos de acero, ideal para la cocina.',price:25000,category:'cocina',img:'assets/producto-2.webp'},
{id:'hog-utensilios',name:'Set de Utensilios de Cocina',desc:'Práctico set para tener tus cubiertos siempre organizados.',price:20000,category:'cocina',img:'assets/producto-3.webp'},
{id:'hog-dispensadores',name:'Set de Dispensadores de Vidrio',desc:'Elegante y práctico para mantener el baño o la cocina ordenados.',price:25000,category:'bano',img:'assets/producto-4.webp'},
{id:'hog-especiero',name:'Especiero Parrillero',desc:'El infaltable para los amantes de la parrilla.',price:8000,category:'cocina',img:'assets/producto-5.webp'},
{id:'hog-despolvillador',name:'Despolvillador de Yerba',desc:'Práctico accesorio para eliminar el polvo de la yerba.',price:10000,category:'cocina',img:'assets/producto-6.webp'},
{id:'hog-neceser',name:'Neceser Organizadora Transparente',desc:'Práctica, moderna y fácil de llevar.',price:5500,category:'organizacion',img:'assets/producto-7.webp'}];
export const categoriasLocales = [['cocina','Cocina','chef-hat'],['organizacion','Organización','boxes'],['bano','Baño','bath'],['decoracion','Decoración','lamp'],['hogar','Hogar','house']];
export const contenidoLocal = {
 business_id:'hogar',
 version_publicada:1,
 tienda:{ nombre:'LA QUEÑA HOGAR', moneda:'ARS', idioma:'es-AR', whatsapp:'5492975811017', alias:'tiendalaquena', email:null, redes:[] },
 tema:{principal:'#252723', secundario:'#f4ece0', fondo:'#FFFFFF', texto:'#252723', acento:'#8b672e', tipografia:'system-ui'},
 secciones:[
  {id:'banner', visible:true, orden:5}, {id:'categorias',visible:true,orden:10},
  {id:'productos',visible:true,orden:30}, {id:'ofertas',visible:true,orden:40},
  {id:'como-comprar',visible:true,orden:50}, {id:'contacto',visible:true,orden:60}
 ],
 textos:{hero_titulo:'Tu casa, todos los días.', hero_subtitulo:'Artículos para cocinar, ordenar y disfrutar tu hogar.', ofertas_vacias:'Cuando haya promociones activas, las encontrarás aquí. No hay ofertas anunciadas por el momento.'},
 medios:{logo:'assets/logo-mark.webp', banner:'assets/portada-hogar.webp', banner_tipo:'imagen', banner_video:null, banners:[], flyers:[], videos:[]},
 ofertas:[], vip:{habilitado:true, descuentos_activos:false, referidos_activos:false, cupos_activos:false}
};

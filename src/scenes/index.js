import { galton, gradient, integral, julia, lorenz } from './math.js';
import { python, sorting } from './code.js';
import { kepler } from './physics.js';

export const SCENES = [
  { id: 'integral', name: 'İntegral', about: 'Dikdörtgenler inceldikçe toplam gerçek alana yaklaşır', make: integral },
  { id: 'gradient', name: 'Gradyan', about: 'Bir nokta yüzeyin en dik yönünden vadiye iner', make: gradient },
  { id: 'lorenz', name: 'Lorenz', about: 'Hiç tekrar etmeyen yörüngenin izi uzar', make: lorenz },
  { id: 'julia', name: 'Julia', about: 'Düz bir daire fraktala açılır', make: julia },
  { id: 'galton', name: 'Galton', about: 'Düşen taneler çan eğrisini kurar', make: galton },
  { id: 'python', name: 'Piton', about: 'Koddan dokunmuş yılan sen çalıştıkça uzar', make: python },
  { id: 'sorting', name: 'Sıralama', about: 'Karışık dizi son saniyede sıraya girer', make: sorting },
  { id: 'kepler', name: 'Kepler', about: 'Gezegen bir oturumda bir tur atar', make: kepler },
];
export const sceneOf = (id) => SCENES.find((s) => s.id === id) ?? SCENES[0];

import play from 'lucide-static/icons/play.svg'; import pause from 'lucide-static/icons/pause.svg';
import check from 'lucide-static/icons/check.svg'; import plus from 'lucide-static/icons/plus.svg'; import minus from 'lucide-static/icons/minus.svg';
import down from 'lucide-static/icons/chevron-down.svg'; import left from 'lucide-static/icons/chevron-left.svg'; import right from 'lucide-static/icons/chevron-right.svg';
import chart from 'lucide-static/icons/chart-no-axes-column.svg'; import scene from 'lucide-static/icons/spline.svg';
import mini from 'lucide-static/icons/picture-in-picture-2.svg'; import sound from 'lucide-static/icons/volume-2.svg'; import mute from 'lucide-static/icons/volume-x.svg';
import full from 'lucide-static/icons/maximize.svg'; import pencil from 'lucide-static/icons/pencil.svg'; import trash from 'lucide-static/icons/trash-2.svg'; import close from 'lucide-static/icons/x.svg';
import program from 'lucide-static/icons/network.svg'; import out from 'lucide-static/icons/arrow-up-right.svg';
const all = { play, pause, check, plus, minus, down, left, right, chart, scene, mini, sound, mute, full, pencil, trash, close, program, out };
const box = document.createElement('div');
export function icon(name, size = 16) {
  box.innerHTML = all[name].replace(/<!--[\s\S]*?-->/g, '');
  const s = box.firstElementChild;
  s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('stroke-width', '1.8'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', `icon i-${name}`);
  return s;
}

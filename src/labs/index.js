import { float, hash, merge, rule, search, sets } from './logic.js';
import { bayes, descent, det, eigen, grid, monte, race, tangent } from './math.js';
import { attention, causal, context, conv, digit, graph, heat, logistic, names, overfit, playground, regress, svd } from './ml.js';
// Programın her gününe, o günün konusunu elle oynatan bir deney
export const DAYS = [rule, sets, merge, grid, det, eigen, hash, tangent, descent, search, bayes, monte, float, graph, regress, logistic, overfit, svd, graph, digit, graph, playground, names, race, conv, attention, causal, context, heat, attention];
export const LABS = [...new Set(DAYS)];
export const labOf = (day) => DAYS[Math.max(0, Math.min(DAYS.length - 1, day - 1))];

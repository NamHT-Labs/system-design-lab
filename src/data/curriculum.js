import { MODULES } from './modules.js';
import { foundationsLessons } from './lessons/01-foundations.js';
import { networkingLbLessons } from './lessons/02-networking-lb.js';
import { apiCommsLessons } from './lessons/03-api-comms.js';
import { cachingDbLessons } from './lessons/04-caching-db.js';
import { dbScaleStorageLessons } from './lessons/05-dbscale-storage.js';
import { archMicroLessons } from './lessons/06-arch-micro.js';
import { distributedLessons } from './lessons/07-distributed.js';
import { dsBigDataLessons } from './lessons/08-ds-bigdata.js';
import { deployObsSecLessons } from './lessons/09-deploy-obs-sec.js';

export { MODULES };

export const LESSONS = [
  ...foundationsLessons,
  ...networkingLbLessons,
  ...apiCommsLessons,
  ...cachingDbLessons,
  ...dbScaleStorageLessons,
  ...archMicroLessons,
  ...distributedLessons,
  ...dsBigDataLessons,
  ...deployObsSecLessons,
].map((lesson, index) => ({
  ...lesson,
  index,
}));

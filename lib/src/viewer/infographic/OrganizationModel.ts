import { mergeSkillPeriods } from '../../analyzer/SkillAnalyzer';
import { differenceInMonths } from '../../Time';
import { isDated, normalize, type Dated, type ResumeIndex } from '../ResumeModel';
import { monthAt } from './AnalysisModel';

export function organizations(resume: ResumeIndex) {
  const map = new Map<string, Dated[]>();
  for (const r of resume.work.filter(isDated)) {
    if (r.start > resume.now || (!r.item.name?.trim() && !r.item.company?.trim())) continue;
    const key = normalize(r.name);
    const list = map.get(key) || [];
    list.push(r);
    map.set(key, list);
  }
  return [...map]
    .map(([key, jobs]) => {
      const roles = jobs.sort((a, b) => a.start - b.start || a.stop - b.stop || a.idx - b.idx);
      const periods = mergeSkillPeriods(
        roles.map((r) => ({
          startDate: monthAt(r.start),
          endDate: monthAt(Math.min(r.stop, resume.now)),
        })),
      );
      const months = periods.reduce(
        (total, p) => total + differenceInMonths(p.startDate, p.endDate),
        0,
      );
      // Different titles may overlap inside one organization. Split those
      // spans into lanes, while counting their shared months only once.
      const lanes: number[] = [];
      const bars = roles.map((r) => {
        let lane = lanes.findIndex((stop) => stop <= r.start);
        if (lane < 0) lane = lanes.length;
        lanes[lane] = r.stop;
        return { entry: r, lane, end: Math.min(r.stop, resume.now) };
      });
      const start = roles[0].start;
      const end = bars.reduce((v, b) => Math.max(v, b.end), start);
      const current = roles.some((r) => r.open);
      return {
        key,
        name: roles[0].name,
        start,
        end,
        current,
        months,
        bars,
        roles,
        lanes: lanes.length,
      };
    })
    .sort((a, b) => a.start - b.start || a.end - b.end || a.name.localeCompare(b.name));
}

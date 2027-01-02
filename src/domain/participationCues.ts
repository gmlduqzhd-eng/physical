import { z } from 'zod';

export { MAX_PARTICIPATION_HASH_LENGTH, readParticipationCues } from './participationCuesRead.js';

const cue = z.string().trim().min(1).max(100).refine(value => !/[\r\n]/.test(value));

export const participationCuesSchema = z.object({
  activityId: z.string().min(1).max(100),
  mission: cue,
  roles: cue,
  waiting: cue,
}).strict();

export type ParticipationCues = z.infer<typeof participationCuesSchema>;

export function participationLink(origin: string, cues: ParticipationCues) {
  const approved = participationCuesSchema.parse(cues);
  const fragment = new URLSearchParams({ participation: JSON.stringify(approved) });
  return `${origin}/play/${encodeURIComponent(approved.activityId)}#${fragment}`;
}

import type { TurnReport } from '../../sim/campaign/turnReport/types';
import { reportSections } from '../../sim/campaign/turnReport/selectors';
import { closeOverlay, sectionsView, showOverlay } from './overlay';

export const REPORT_ID = 'turn-report';
/** The end-of-turn report. CONTINUE is the only way out, so the report cannot be skipped by accident and is shown once. */
export function showTurnReport(r: TurnReport, onContinue: () => void): void {
  showOverlay({ id: REPORT_ID, title: 'END OF TURN REPORT', subtitle: `Round ${r.fromRound} to round ${r.toRound}`, body: sectionsView(reportSections(r)),
    buttons: [{ label: 'CONTINUE', primary: true, testid: 'report-continue', onPress: () => { closeOverlay(REPORT_ID); onContinue(); } }] });
}

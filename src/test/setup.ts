import { setAiEnabled } from '../sim/campaign/ai';
// The campaign AI is off in the older rule tests (they place armies by hand and must stay still); the AI tests turn it on themselves.
setAiEnabled(false);

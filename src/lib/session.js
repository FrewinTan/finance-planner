// Window event sent when you're no longer signed in (see Gate.jsx).
export const SIGNED_OUT = 'finance-planner:signed-out';

export const announceSignedOut = () => window.dispatchEvent(new Event(SIGNED_OUT));

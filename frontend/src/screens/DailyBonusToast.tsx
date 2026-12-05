import { useEffect } from 'react';
import { useSession } from '../auth/session';

/** Aviso breve del premio por entrar hoy. */
export function DailyBonusToast() {
  const amount = useSession((s) => s.dailyBonus);
  const dismiss = useSession((s) => s.dismissDailyBonus);
  useEffect(() => {
    if (amount === null) return;
    const t = setTimeout(dismiss, 4500);
    return () => clearTimeout(t);
  }, [amount, dismiss]);
  if (amount === null) return null;
  return (
    <button type="button" className="toast" onClick={dismiss} data-testid="daily-bonus">
      <i className="coin" /> <b>+{amount} monedas</b> por entrar hoy
    </button>
  );
}

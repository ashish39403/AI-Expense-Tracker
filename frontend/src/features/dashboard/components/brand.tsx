import { WalletCards } from "lucide-react";

export function Brand() {
  return (
    <a className="brand-lockup" href="#overview" aria-label="Moneva home">
      <span className="brand-mark"><WalletCards aria-hidden="true" /></span>
      <span className="brand-name">moneva</span>
    </a>
  );
}

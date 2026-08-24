import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { connectWs } from '../ws';
import SummaryCard from '../components/SummaryCard.jsx';
import WalletCard from '../components/WalletCard.jsx';
import CustomerList from '../components/CustomerList.jsx';
import TradeHistory from '../components/TradeHistory.jsx';

export default function Account() {
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    api.summary().then(setSummary).catch(() => {});
    // Live-updated on every new market trade, since unrealized P&L is
    // marked against the latest market price, not just this user's trades.
    const disconnect = connectWs((msg) => {
      if (msg.type === 'summary') setSummary(msg.data);
    });
    return disconnect;
  }, []);

  return (
    <div className="page">
      <SummaryCard summary={summary} />
      <WalletCard />
      <CustomerList />
      <TradeHistory />
    </div>
  );
}

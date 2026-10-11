// Generated from webapp/components/goals-screen.jsx by tests/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// Goals screen — list with progress rings + status pills, and a detail view.

var {
  MoneyDisplay,
  StatusPill,
  ProgressRing,
  Icon,
  formatMoney,
  ScreenNudge
} = window.FC;
window.FC.GoalsScreen = function GoalsScreen({
  blurred,
  data,
  displayFont
}) {
  const goals = data.goals || [];
  const baseCurrency = data.profile && data.profile.baseCurrency || 'EUR';
  const firstSlipping = goals.find(g => {
    const a = analyzeGoal(g, data.today);
    return a.status === 'slipping' || a.status === 'off-track';
  }) || goals[0];
  const [activeId, setActiveId] = React.useState(firstSlipping ? firstSlipping.id : null);
  if (!goals.length) {
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 24
      }
    }, /*#__PURE__*/React.createElement("h1", {
      style: {
        margin: 0,
        fontSize: 28,
        lineHeight: '36px',
        fontWeight: 600,
        letterSpacing: '-0.02em'
      }
    }, "Goals"), /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      style: {
        padding: 48,
        textAlign: 'center'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 32,
        marginBottom: 12
      }
    }, "\uD83C\uDFAF"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 18,
        fontWeight: 600,
        marginBottom: 6,
        fontFamily: 'var(--font-display)'
      }
    }, "Set your first savings goal"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 14,
        color: 'var(--text-secondary)',
        marginBottom: 18
      }
    }, "The app will tell you if you're on pace."), /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-primary",
      onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-goal'))
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "plus",
      size: 14
    }), " New goal")));
  }
  const active = goals.find(g => g.id === activeId) || goals[0];
  const activeAnalysis = analyzeGoal(active, data.today);
  const activeStatus = activeAnalysis.status;
  const activeCurrency = active.currency || baseCurrency;
  const progress = active.target ? active.current / active.target : 0;
  const hasContrib = activeAnalysis.hasContrib;
  const projectedDate = activeAnalysis.projectedDate;
  const deadlineDate = activeAnalysis.deadlineDate;
  const slipMonths = activeAnalysis.slipMonths;
  const totalCommitted = goals.reduce((s, g) => s + g.current, 0);
  const totalTarget = goals.reduce((s, g) => s + g.target, 0);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 24
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      gap: 24
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 28,
      lineHeight: '36px',
      fontWeight: 600,
      letterSpacing: '-0.02em'
    }
  }, "Goals"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, data.goals.length, " active \xB7 ", blurred ? '••••' : formatMoney(totalCommitted, baseCurrency), " of ", blurred ? '••••' : formatMoney(totalTarget, baseCurrency), " committed")), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-primary",
    style: {
      height: 34
    },
    onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-goal'))
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 14
  }), " New goal")), /*#__PURE__*/React.createElement(ScreenNudge, {
    id: "goals",
    data: data
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
      gap: 12
    }
  }, data.goals.map(g => /*#__PURE__*/React.createElement("button", {
    key: g.id,
    onClick: () => setActiveId(g.id),
    className: "fc-card",
    style: {
      padding: 16,
      textAlign: 'left',
      border: g.id === activeId ? `1.5px solid var(--accent)` : '1px solid var(--border)',
      cursor: 'pointer',
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      transition: 'transform 150ms var(--ease), border-color 150ms var(--ease)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'space-between'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 22
    }
  }, g.icon), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement(StatusPill, {
    status: analyzeGoal(g, data.today).status
  }), /*#__PURE__*/React.createElement("span", {
    role: "button",
    title: "Edit goal",
    onClick: e => {
      e.stopPropagation();
      window.dispatchEvent(new CustomEvent('fc:edit-goal', {
        detail: {
          id: g.id
        }
      }));
    },
    style: {
      width: 22,
      height: 22,
      borderRadius: 6,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'var(--text-tertiary)',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "settings",
    size: 12
  })))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 600,
      letterSpacing: '-0.005em'
    }
  }, g.title), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      marginTop: 2
    }
  }, "by ", window.FC.localDate(g.deadline).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      height: 6,
      borderRadius: 3,
      background: 'var(--surface-sunken)',
      overflow: 'hidden',
      marginBottom: 6
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: `${Math.min(100, g.current / g.target * 100)}%`,
      height: '100%',
      background: analyzeGoal(g, data.today).status === 'off-track' ? 'var(--negative)' : analyzeGoal(g, data.today).status === 'slipping' ? 'var(--warning)' : 'var(--accent)',
      transition: 'width 600ms var(--ease)'
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'baseline'
    }
  }, /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: g.current,
    currency: g.currency || baseCurrency,
    size: "body",
    blurred: blurred
  }), /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, "/ ", blurred ? '••••' : formatMoney(g.target, g.currency || baseCurrency))))))), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 28,
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
      gap: 32
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 14
    }
  }, /*#__PURE__*/React.createElement(ProgressRing, {
    value: progress,
    size: 180,
    stroke: 14,
    status: activeStatus,
    label: `${Math.round(progress * 100)}%`
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 22
    }
  }, active.icon), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 18,
      fontWeight: 600,
      marginTop: 4,
      letterSpacing: '-0.01em'
    }
  }, active.title)), /*#__PURE__*/React.createElement(StatusPill, {
    status: activeStatus
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      width: '100%',
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
      gap: 12,
      marginTop: 8
    }
  }, /*#__PURE__*/React.createElement(KV, {
    label: "Saved",
    value: /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: active.current,
      currency: activeCurrency,
      size: "body",
      blurred: blurred
    })
  }), /*#__PURE__*/React.createElement(KV, {
    label: "Target",
    value: /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: active.target,
      currency: activeCurrency,
      size: "body",
      blurred: blurred
    })
  }), /*#__PURE__*/React.createElement(KV, {
    label: "Per month",
    value: /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: active.contribMonthly,
      currency: activeCurrency,
      size: "body",
      blurred: blurred
    })
  }), /*#__PURE__*/React.createElement(KV, {
    label: "Deadline",
    value: /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 13,
        fontWeight: 600
      }
    }, deadlineDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }))
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 18
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 16,
      borderRadius: 12,
      background: activeStatus === 'off-track' ? 'var(--negative-soft)' : activeStatus === 'slipping' ? 'var(--warning-soft)' : 'var(--positive-soft)',
      color: activeStatus === 'off-track' ? 'var(--negative)' : activeStatus === 'slipping' ? 'var(--warning)' : 'var(--positive)',
      fontSize: 14,
      lineHeight: 1.55
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 700,
      letterSpacing: '0.6px',
      textTransform: 'uppercase',
      marginBottom: 4,
      opacity: 0.7
    }
  }, "Pace analysis"), !hasContrib ? /*#__PURE__*/React.createElement(React.Fragment, null, "No monthly contribution set yet \u2014 add one to see your projected completion date.") : slipMonths <= 0 ? /*#__PURE__*/React.createElement(React.Fragment, null, "At your current pace of ", /*#__PURE__*/React.createElement("strong", null, formatMoney(active.contribMonthly, activeCurrency), "/month"), ", you'll reach this goal on", ' ', /*#__PURE__*/React.createElement("strong", null, projectedDate.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  })), ' ', " \u2014 comfortably before your deadline.") : /*#__PURE__*/React.createElement(React.Fragment, null, "At your current pace of ", /*#__PURE__*/React.createElement("strong", null, formatMoney(active.contribMonthly, activeCurrency), "/month"), ", you'll reach this goal on", ' ', /*#__PURE__*/React.createElement("strong", null, projectedDate.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  })), slipMonths > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, " \u2014 ", /*#__PURE__*/React.createElement("strong", null, slipMonths, " ", slipMonths === 1 ? 'month' : 'months', " past"), " your ", deadlineDate.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  }), " deadline."))), hasContrib && isFinite(slipMonths) && slipMonths > 0 && (() => {
    const ccy = activeCurrency;
    const remaining = Math.max(0, active.target - active.current);
    const monthsLeft = Math.max(1, Math.round((deadlineDate - new Date(data.today || Date.now())) / (1000 * 60 * 60 * 24 * 30)));
    const requiredMonthly = Math.ceil(remaining / monthsLeft);
    const extraMonthly = Math.max(0, requiredMonthly - (active.contribMonthly || 0));
    return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)',
        fontWeight: 600,
        letterSpacing: '0.5px',
        textTransform: 'uppercase',
        marginBottom: 10
      }
    }, "Concrete actions"), /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
        gap: 10
      }
    }, /*#__PURE__*/React.createElement(Suggestion, {
      label: `Add ${formatMoney(extraMonthly, ccy)}/month`,
      detail: `Lift to ${formatMoney(requiredMonthly, ccy)}/mo to hit your deadline.`,
      icon: "\u2197",
      onClick: () => {
        if (!confirm(`Set monthly contribution to ${formatMoney(requiredMonthly, ccy)}?`)) return;
        window.FCStore.update('goals', active.id, {
          contribMonthly: requiredMonthly
        });
        window.dispatchEvent(new CustomEvent('fc:goal-saved'));
      }
    }), /*#__PURE__*/React.createElement(Suggestion, {
      label: `Push deadline by ${slipMonths} ${slipMonths === 1 ? 'month' : 'months'}`,
      detail: `Stay at ${formatMoney(active.contribMonthly || 0, ccy)}/mo, slip target.`,
      icon: "\uD83D\uDCC5",
      onClick: () => {
        const newDate = new Date(deadlineDate);
        newDate.setMonth(newDate.getMonth() + slipMonths);
        const iso = newDate.toISOString().slice(0, 10);
        const pretty = newDate.toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric'
        });
        if (!confirm(`Push deadline to ${pretty}?`)) return;
        window.FCStore.update('goals', active.id, {
          deadline: iso
        });
        window.dispatchEvent(new CustomEvent('fc:goal-saved'));
      }
    }), active.linkedAccountId ? /*#__PURE__*/React.createElement(Suggestion, {
      label: "Move money to it",
      detail: `Log a transfer of ${formatMoney(remaining, ccy)} into its account.`,
      icon: "\u25C6",
      onClick: () => {
        window.dispatchEvent(new CustomEvent('fc:add-transaction'));
      }
    }) : /*#__PURE__*/React.createElement(Suggestion, {
      label: "One-time top-up",
      detail: `${formatMoney(remaining, ccy)} lump closes the gap.`,
      icon: "\u25C6",
      onClick: () => {
        const raw = prompt(`Top-up amount (${ccy}):`, String(remaining));
        if (!raw) return;
        const n = parseFloat(raw);
        if (isNaN(n) || n <= 0) {
          alert('Enter a positive number.');
          return;
        }
        window.FCStore.update('goals', active.id, {
          current: (active.current || 0) + n
        });
        window.dispatchEvent(new CustomEvent('fc:goal-saved'));
      }
    }), /*#__PURE__*/React.createElement(Suggestion, {
      label: "Redirect spending",
      detail: `Trim variable categories by ${formatMoney(extraMonthly, ccy)}/mo.`,
      icon: "\u2702",
      onClick: () => {
        location.href = 'budgets.html';
      }
    })));
  })(), /*#__PURE__*/React.createElement(ContribHistory, {
    blurred: blurred,
    goal: active,
    transactions: data.transactions || []
  }))));
};
function analyzeGoal(g, today) {
  const current = g.current || 0;
  const target = g.target || 0;
  const contrib = g.contribMonthly || 0;
  const hasContrib = contrib > 0;
  const remaining = Math.max(0, target - current);
  const monthsToTarget = hasContrib ? remaining / contrib : Infinity;
  const projectedDate = new Date(today || Date.now());
  if (isFinite(monthsToTarget)) projectedDate.setMonth(projectedDate.getMonth() + Math.ceil(monthsToTarget));
  const deadlineDate = window.FC.localDate(g.deadline);
  const slipMonths = isFinite(monthsToTarget) ? Math.round((projectedDate - deadlineDate) / (1000 * 60 * 60 * 24 * 30)) : Infinity;
  const status = remaining <= 0 ? 'on-track' : !hasContrib ? 'off-track' : slipMonths > 0 ? g.status === 'off-track' ? 'off-track' : 'slipping' : 'on-track';
  return {
    hasContrib,
    monthsToTarget,
    projectedDate,
    deadlineDate,
    slipMonths,
    status
  };
}
function KV({
  label,
  value
}) {
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase'
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 2
    }
  }, value));
}
function Suggestion({
  label,
  detail,
  icon,
  onClick
}) {
  return /*#__PURE__*/React.createElement("button", {
    className: "fc-card-flat",
    onClick: onClick,
    style: {
      padding: 12,
      textAlign: 'left',
      display: 'flex',
      alignItems: 'flex-start',
      gap: 10,
      cursor: 'pointer',
      transition: 'border-color 150ms var(--ease), background 150ms var(--ease)'
    },
    onMouseEnter: e => {
      e.currentTarget.style.borderColor = 'var(--accent)';
      e.currentTarget.style.background = 'var(--accent-tint)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.borderColor = 'var(--border)';
      e.currentTarget.style.background = 'transparent';
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 32,
      height: 32,
      borderRadius: 8,
      background: 'var(--surface-sunken)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 16,
      flex: 'none'
    }
  }, icon), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      marginBottom: 2
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--text-secondary)'
    }
  }, detail)), /*#__PURE__*/React.createElement(Icon, {
    name: "chevron",
    size: 14,
    color: "var(--text-tertiary)"
  }));
}

// Money that actually reached the goal's linked account, by month, for the
// last seven months. Nothing is drawn for an unlinked goal or an empty history:
// a made-up bar chart on a fresh goal is worse than no chart.
function ContribHistory({
  blurred,
  goal,
  transactions
}) {
  if (!goal || !goal.linkedAccountId) return null;
  const now = new Date();
  const buckets = [];
  for (let back = 6; back >= 0; back--) {
    const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
    buckets.push({
      ym: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'),
      label: d.toLocaleString('en', {
        month: 'short'
      }),
      v: 0
    });
  }
  (transactions || []).forEach(t => {
    if (t.accountId !== goal.linkedAccountId) return;
    const amt = typeof t.amountOriginal === 'number' ? t.amountOriginal : t.amount || 0;
    if (amt <= 0) return;
    const b = buckets.find(x => x.ym === String(t.date || '').slice(0, 7));
    if (b) b.v += amt;
  });
  const vals = buckets.map(b => b.v);
  const months = buckets.map(b => b.label);
  const max = Math.max(...vals);
  if (!(max > 0)) return null;
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase',
      marginBottom: 10
    }
  }, "Contributions, last 7 months"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      gap: 6,
      height: 72,
      filter: blurred ? 'blur(4px)' : undefined
    }
  }, vals.map((v, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      width: '100%',
      display: 'flex',
      alignItems: 'flex-end'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: '100%',
      height: `${v / max * 100}%`,
      background: i === vals.length - 1 ? 'var(--accent)' : 'var(--accent-tint)',
      border: i === vals.length - 1 ? 'none' : `1px solid var(--accent)`,
      borderRadius: 4,
      transition: 'height 600ms var(--ease)'
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: 'var(--text-tertiary)'
    }
  }, months[i])))));
}

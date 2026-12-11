const plans = [
  { id: 1, name: "Basic", price: 199, features: ["Mobile only", "480p quality", "1 screen"] },
  { id: 2, name: "Standard", price: 299, pop: true, features: ["Mobile + TV", "1080p HD", "2 screens", "No ads"] },
  { id: 3, name: "Premium", price: 499, features: ["All devices", "4K Ultra HD", "4 screens", "Downloads"] }
];

const DAY = 24 * 60 * 60 * 1000;

module.exports = function (app, { auth, saveDB }) {

  app.get('/api/plans', (req, res) => res.json(plans));

  app.post('/api/subscribe', auth, (req, res) => {
    const plan = plans.find(p => p.id === Number(req.body.planId));
    if (!plan) return res.status(400).json({ error: 'Unknown plan.' });
    const user = req.user;
    if (user.planId === plan.id) {
      return res.status(400).json({ error: `You are already on the ${plan.name} plan.` });
    }
    const action = user.planId ? 'switched' : 'subscribed';
    const now = new Date().toISOString();
    user.planId = plan.id;
    user.subscribedAt = now;
    user.history = user.history || [];
    user.history.push({ action, plan: plan.name, price: plan.price, date: now });
    saveDB(req.db);
    res.json({
      message: action === 'switched'
        ? `You switched to ${plan.name}.`
        : `You are now subscribed to ${plan.name}.`,
      plan
    });
  });

  app.post('/api/cancel', auth, (req, res) => {
    const user = req.user;
    const plan = plans.find(p => p.id === user.planId);
    if (!plan) return res.status(400).json({ error: 'You have no active plan to cancel.' });
    user.history = user.history || [];
    user.history.push({ action: 'cancelled', plan: plan.name, price: plan.price, date: new Date().toISOString() });
    user.planId = null;
    user.subscribedAt = null;
    saveDB(req.db);
    res.json({ message: 'Your subscription has been cancelled.' });
  });

  app.get('/api/subscription/status', auth, (req, res) => {
    const user = req.user;
    const plan = plans.find(p => p.id === user.planId);
    if (!plan) return res.json({ active: false, plan: null });
    const renewsAt = new Date(new Date(user.subscribedAt).getTime() + 30 * DAY);
    const daysLeft = Math.ceil((renewsAt - Date.now()) / DAY);
    res.json({
      active: daysLeft > 0,
      plan,
      startedAt: user.subscribedAt,
      renewsAt: renewsAt.toISOString(),
      daysLeft: Math.max(daysLeft, 0)
    });
  });

  app.get('/api/subscription/history', auth, (req, res) => {
    res.json([...(req.user.history || [])].reverse());
  });
};

module.exports.plans = plans;
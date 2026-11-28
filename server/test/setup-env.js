// Imported first by every test so config.js sees NODE_ENV=test: in-memory databases,
// no login rate limit, no demo data. Set here rather than in the npm script so it also
// works in Windows shells.
process.env.NODE_ENV = "test";

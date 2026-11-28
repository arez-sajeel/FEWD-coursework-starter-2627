import config from "./config.js";
import { createApp } from "./app.js";
import { ensureDemoData, DEMO_USERNAME, DEMO_PASSWORD } from "./db/demoData.js";

if (!config.isTest && (await ensureDemoData())) {
  console.log(
    `Empty database: created demo user "${DEMO_USERNAME}" (password "${DEMO_PASSWORD}") with sample tasks.`
  );
}

const server = createApp().listen(config.port, () => {
  console.log(`Server running on http://localhost:${server.address().port}`);
});

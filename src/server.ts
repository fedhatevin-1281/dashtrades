import app from "./apiApp.js";
const port = Number(process.env.PORT ?? 3001);

app.listen(port, () => {
  console.log(`Dashtrades API listening on port ${port}`);
});

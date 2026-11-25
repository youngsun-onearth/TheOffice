const { _electron: electron } = require("./test-electron.cjs");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  assert = require("node:assert/strict");
async function stateWhen(page, check, timeout = 60000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const s = await page.evaluate(() => window.office.snapshot());
    if (check(s)) return s;
    await page.waitForTimeout(70);
  }
  throw new Error("State timeout");
}
(async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "office-cast-")),
    project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(
    path.join(project, "README.md"),
    "# Animation verification\nNo project work has been assigned.\n",
  );
  const env = { ...process.env, PIXEL_OFFICE_DATA: path.join(root, "data") };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({ args: ["."], env });
  const errors = [];
  try {
    const page = await app.firstWindow();
    page.on("pageerror", (e) => errors.push(e.message));
    await stateWhen(page, (s) => s.connection.models.length > 0);
    const info = await page.evaluate(async (project) => {
      const d = await window.office.createDepartment(
        "The Office 출입 테스트",
        project,
      );
      const model = (await window.office.snapshot()).connection.models[0].model;
      return { id: d.id, model };
    }, project);
    const member = await page.evaluate(
      ({ id, model }) =>
        window.office.hire(
          id,
          "Dwight Schrute",
          "아직 업무를 배정받지 않은 개발자",
          model,
          "read-only",
          "developer",
          { gender: "male", style: 2 },
        ),
      info,
    );
    const actor = () => page.locator(`[data-member-id="${member.id}"]`);
    await actor().waitFor();
    assert.equal(await actor().getAttribute("data-phase"), "greeting");
    await page
      .locator(".room-art")
      .screenshot({ path: ".test-artifacts/15-cast-arrival.png" });
    await page.waitForFunction(
      (id) =>
        document.querySelector(`[data-member-id="${id}"]`)?.dataset.phase ===
        "walking",
      member.id,
    );
    const frames = new Set();
    for (let i = 0; i < 12; i++) {
      frames.add(
        await actor().locator(".cast-person").getAttribute("data-frame"),
      );
      await page.waitForTimeout(110);
    }
    assert.ok(
      frames.has("1") && frames.has("2"),
      `both walking contacts: ${[...frames]}`,
    );
    await stateWhen(
      page,
      (s) => s.state.members[0] && !s.state.members[0].journey,
    );
    await page
      .getByRole("button", { name: "Dwight Schrute 퇴사 처리", exact: true })
      .click();
    await stateWhen(
      page,
      (s) => s.state.members[0]?.status === "retiring",
      90000,
    );
    assert.equal(await actor().getAttribute("data-phase"), "packing");
    assert.equal(await actor().locator(".packing-box").count(), 1);
    const aligned = async () => {
      const drift = await actor().evaluate((g) => {
        const svg = g.ownerSVGElement,
          p = svg.createSVGPoint();
        p.x = Number(g.dataset.x);
        p.y = Number(g.dataset.y);
        const screen = p.matrixTransform(svg.getScreenCTM()), inner = g.querySelector(".cast-body>svg"), center = inner.createSVGPoint();
        center.x = inner.viewBox.baseVal.x + inner.viewBox.baseVal.width / 2;
        center.y = inner.viewBox.baseVal.y + inner.viewBox.baseVal.height / 2;
        return Math.abs(center.matrixTransform(inner.getScreenCTM()).x - screen.x);
      });
      assert.ok(drift < 8, `sprite alignment ${drift}`);
    };
    await aligned();
    await page
      .locator(".room-art")
      .screenshot({ path: ".test-artifacts/16-packing-box.png" });
    await page.waitForFunction(
      (id) =>
        document.querySelector(`[data-member-id="${id}"]`)?.dataset.phase ===
        "walking",
      member.id,
    );
    assert.equal(await actor().locator(".carried-box").count(), 1);
    await aligned();
    const before = await actor().getAttribute("data-x");
    await page.waitForTimeout(500);
    const after = await actor().getAttribute("data-x");
    assert.notEqual(before, after);
    await page
      .locator(".room-art")
      .screenshot({ path: ".test-artifacts/17-walking-out.png" });
    const arriving = await stateWhen(
      page,
      (s) =>
        s.state.members[0]?.id !== member.id &&
        s.state.members[0]?.journey?.kind === "arrival",
    );
    const next = arriving.state.members[0];
    assert.equal(next.generation, 2);
    assert.equal(next.threadId, undefined);
    assert.deepEqual(next.appearance, member.appearance);
    assert.equal(next.color, member.color);
    assert.equal(next.name, member.name);
    assert.equal(
      await page
        .locator(`[data-member-id="${next.id}"]`)
        .getAttribute("data-phase"),
      "greeting",
    );
    await page.waitForTimeout(300);
    await page
      .locator(".room-art")
      .screenshot({ path: ".test-artifacts/18-newcomer-greeting.png" });
    const complete = await stateWhen(
      page,
      (s) =>
        s.state.members[0]?.id === next.id &&
        !s.state.members[0]?.journey &&
        s.state.members[0]?.status === "idle",
      90000,
    );
    assert.equal(complete.state.archives[0].id, member.id);
    assert.ok(complete.state.members[0].hasOnboarded);
    assert.ok(complete.state.members[0].threadId);
    assert.notEqual(
      complete.state.members[0].threadId,
      complete.state.archives[0].threadId,
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS actual Codex lifecycle: greeting through entrance, opposite walk frames, pack box, carry to door, replacement enters and greets, fresh session reads handoff then waits.",
    );
    console.log("Test data:", root);
  } finally {
    await app.evaluate(({ app }) => app.exit());
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

// Prints "N passed" / "N failed" so the TDD gate can read the result of `npm test`.
export default async function* summaryReporter(source) {
  let passed = 0;
  let failed = 0;
  for await (const event of source) {
    if (event.data?.details?.type === 'suite') continue;
    if (event.type === 'test:pass') passed += 1;
    if (event.type === 'test:fail') failed += 1;
  }
  yield `\n${passed} passed\n`;
  if (failed > 0) yield `${failed} failed\n`;
}

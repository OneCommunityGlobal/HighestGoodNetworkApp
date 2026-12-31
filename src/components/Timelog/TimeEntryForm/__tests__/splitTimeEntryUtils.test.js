import { readSplitDraft, splitDraftKey, splitValidation } from '../splitTimeEntryUtils';

it.each(['not json', '{}', '{"payload":{"personId":"user"},"rows":[null,null]}', '{"payload":{"personId":"another"},"rows":[]}'])('ignores malformed recovery data: %s', value => {
  localStorage.setItem(splitDraftKey('user'), value);
  expect(readSplitDraft('user')).toBeNull();
  localStorage.clear();
});

it('validates rows against the active option list in either mode', () => {
  const notes = 'Ten words of work notes for this split row with a link https://example.org/pr';
  const rows = ['p1', 'p2'].map(taskId => ({ taskId, hours: '1', minutes: '0', notes }));
  expect(splitValidation(rows, 120, ['p1', 'p2'], true)).toBe('');
  expect(splitValidation(rows, 120, ['t1', 't2'], true)).toBe(
    'Choose one of your projects for every row.',
  );
  expect(splitValidation(rows, 120, ['t1', 't2'])).toBe('Choose an assigned task for every row.');
});

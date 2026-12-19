import { fireEvent, screen } from '@testing-library/react';

export const changeEntryFields = ({ subject, url, content, tags, privacy }) => {
  [
    [/Entry subject/i, subject],
    [/Original article URL/i, url],
    [/Entry content/i, content],
    [/^Tags$/i, tags],
    [/Entry privacy/i, privacy],
  ].forEach(([label, value]) => {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  });
};

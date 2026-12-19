import { fireEvent, render, screen } from '@testing-library/react';
import LiveJournalPostEditor from '../LiveJournalPostEditor';

const { copyText } = vi.hoisted(() => ({ copyText: vi.fn() }));
vi.mock('../../../shared/autoPosterUtils', () => ({ copyText }));

const createProps = overrides => ({
  styles: new Proxy({}, { get: (_, key) => key }),
  darkMode: false,
  buttonStyle: vi.fn(() => ({})),
  handleReset: vi.fn(),
  title: 'Entry subject',
  setTitle: vi.fn(),
  titleInvalid: false,
  trimmedTitle: 'Entry subject',
  originalUrl: 'https://example.com/post',
  setOriginalUrl: vi.fn(),
  urlInvalid: false,
  content: 'Entry content',
  setContent: vi.fn(),
  contentInvalid: false,
  trimmedContent: 'Entry content',
  tagsText: 'news, updates',
  setTagsText: vi.fn(),
  tags: ['news', 'updates'],
  removeTag: vi.fn(),
  privacy: 'public',
  setPrivacy: vi.fn(),
  handleScheduleClick: vi.fn(),
  openLiveJournalEditor: vi.fn(),
  readyToCopy: true,
  preview: 'Entry preview',
  ...overrides,
});

describe('LiveJournalPostEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates entry fields and invokes every editor action', () => {
    const props = createProps();
    render(<LiveJournalPostEditor {...props} />);

    fireEvent.change(screen.getByLabelText(/Entry subject/i), {
      target: { value: 'New subject' },
    });
    fireEvent.change(screen.getByLabelText(/Original article URL/i), {
      target: { value: 'https://example.org/article' },
    });
    fireEvent.change(screen.getByLabelText(/Entry content/i), {
      target: { value: 'New content' },
    });
    fireEvent.change(screen.getByLabelText(/^Tags$/i), {
      target: { value: 'new tags' },
    });
    fireEvent.change(screen.getByLabelText(/Entry privacy/i), {
      target: { value: 'friends' },
    });

    expect(props.setTitle).toHaveBeenCalledWith('New subject');
    expect(props.setOriginalUrl).toHaveBeenCalledWith('https://example.org/article');
    expect(props.setContent).toHaveBeenCalledWith('New content');
    expect(props.setTagsText).toHaveBeenCalledWith('new tags');
    expect(props.setPrivacy).toHaveBeenCalledWith('friends');

    fireEvent.click(screen.getByRole('button', { name: 'Copy subject' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy URL' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy content' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy tags' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy full entry' }));
    expect(copyText).toHaveBeenNthCalledWith(1, 'Entry subject', 'Subject');
    expect(copyText).toHaveBeenNthCalledWith(2, 'https://example.com/post', 'Original URL');
    expect(copyText).toHaveBeenNthCalledWith(3, 'Entry content', 'Entry content');
    expect(copyText).toHaveBeenNthCalledWith(4, 'news, updates', 'Tags');
    expect(copyText).toHaveBeenNthCalledWith(5, 'Entry preview', 'LiveJournal entry');

    fireEvent.click(screen.getByRole('button', { name: 'Clear subject' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear URL' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear content' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear tags' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove tag news' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear fields' }));
    fireEvent.click(screen.getByRole('button', { name: 'Schedule this entry' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open LiveJournal' }));

    expect(props.setTitle).toHaveBeenLastCalledWith('');
    expect(props.setOriginalUrl).toHaveBeenLastCalledWith('');
    expect(props.setContent).toHaveBeenLastCalledWith('');
    expect(props.setTagsText).toHaveBeenLastCalledWith('');
    expect(props.removeTag).toHaveBeenCalledWith('news');
    expect(props.handleReset).toHaveBeenCalledOnce();
    expect(props.handleScheduleClick).toHaveBeenCalledOnce();
    expect(props.openLiveJournalEditor).toHaveBeenCalledOnce();
  });

  it('shows validation guidance and disables full-entry copying when invalid', () => {
    render(
      <LiveJournalPostEditor
        {...createProps({
          title: 'x'.repeat(256),
          titleInvalid: true,
          trimmedTitle: '',
          originalUrl: 'invalid-url',
          urlInvalid: true,
          content: '',
          contentInvalid: true,
          trimmedContent: '',
          readyToCopy: false,
          preview: '',
        })}
      />,
    );

    expect(screen.getByText('Add a subject for your LiveJournal entry.')).toBeInTheDocument();
    expect(screen.getByText('Subject cannot exceed 255 characters.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid HTTP(S) URL.')).toBeInTheDocument();
    expect(screen.getByText('Add the main body of your entry.')).toBeInTheDocument();
    expect(
      screen.getByText('Your entry preview will appear here as you type.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy full entry' })).toBeDisabled();
    expect(
      screen.getByText('Add a subject and entry content to enable copying the complete entry.'),
    ).toBeInTheDocument();
  });
});

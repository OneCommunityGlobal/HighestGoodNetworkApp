import { screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { mountApplication, fillProfile } from './jobApplicationTestHelpers';
import { ENDPOINTS } from '../../../utils/URL';

vi.mock('axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('react-toastify', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

const formId = '507f1f77bcf86cd799439011';
const phoneQuestion = {
  _id: '507f1f77bcf86cd799439012',
  questionText: 'Best phone number to reach you at?',
  questionType: 'textbox',
};
const form = { _id: formId, title: 'Software Engineer', questions: [] };

beforeEach(() => {
  vi.clearAllMocks();
  phoneQuestion.isRequired = false;
  form.questions = [
    phoneQuestion,
    {
      _id: '507f1f77bcf86cd799439013',
      questionText: 'Describe your phone support experience',
      questionType: 'textbox',
      isRequired: false,
    },
  ];
  localStorage.clear();
  axios.get.mockImplementation(async url => {
    if (url === ENDPOINTS.GET_JOB_POSITIONS) return { data: { positions: ['Software Engineer'] } };
    if (url === ENDPOINTS.GET_ALL_JOB_FORMS) return { data: { forms: [form] } };
    throw new Error(`Unexpected read: ${url}`);
  });
  axios.post.mockResolvedValue({ data: {} });
});

const mainPhone = () => screen.getByRole('textbox', { name: /^Phone number/i });
const dynamicPhone = () => screen.getByRole('textbox', { name: /Best phone number/i });
const change = (input, value) => fireEvent.change(input, { target: { value } });
const submit = () => fireEvent.submit(screen.getByRole('form', { name: 'Job application' }));

function prepareSubmission() {
  fillProfile();
  fireEvent.click(screen.getByRole('checkbox', { name: /I agree to terms and conditions/i }));
}

describe('job application phone validation', () => {
  it.each([false, true])(
    'validates both fields on blur and correction in darkMode=%s',
    async darkMode => {
      await mountApplication(darkMode);
      for (const input of [mainPhone(), dynamicPhone()]) {
        change(input, 'abcXYZ!!!!!!!');
        expect(input).toHaveAttribute('aria-invalid', 'false');
        fireEvent.blur(input);
        expect(input).toHaveAttribute('aria-invalid', 'true');
        expect(screen.getByRole('alert')).toHaveAttribute(
          'id',
          input.getAttribute('aria-describedby'),
        );
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Enter a valid international phone number',
        );
        expect(screen.getByRole('alert')).toHaveAttribute('role', 'alert');
        change(input, '+123');
        expect(input).toHaveAttribute('aria-invalid', 'true');
        change(input, '+44 20 7946 0018');
        expect(input).toHaveAttribute('aria-invalid', 'false');
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      }
    },
  );

  it.each([true, false])('preserves dynamic required=%s on blur and submission', async required => {
    phoneQuestion.isRequired = required;
    await mountApplication();
    prepareSubmission();
    const input = dynamicPhone();
    expect(input.required).toBe(required);
    change(input, '   ');
    fireEvent.blur(input);
    expect(input).toHaveAttribute('aria-invalid', String(required));
    submit();
    if (required) {
      expect(axios.post).not.toHaveBeenCalled();
      change(input, '+33 1 42 68 53 00');
      submit();
    }
    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
  });

  it('keeps the main phone required', async () => {
    await mountApplication();
    prepareSubmission();
    change(mainPhone(), ' ');
    fireEvent.blur(mainPhone());
    expect(screen.getByRole('alert')).toHaveTextContent('Phone number is required.');
    submit();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it.each(['main', 'dynamic'])('blocks invalid %s phone on submit without blur', async field => {
    await mountApplication();
    prepareSubmission();
    change(dynamicPhone(), '+91 98765 43210');
    const input = field === 'main' ? mainPhone() : dynamicPhone();
    change(input, '+1 111-111-1111');
    submit();
    expect(axios.post).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    change(input, 'still invalid');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    change(input, '+1 (213) 456-7890');
    expect(input).toHaveAttribute('aria-invalid', 'false');
    submit();
    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
  });

  it('leaves unrelated dynamic text questions unaffected', async () => {
    await mountApplication();
    prepareSubmission();
    const input = screen.getByRole('textbox', { name: /Describe your phone support experience/i });
    change(input, 'Letters and symbols !!! are valid prose');
    fireEvent.blur(input);
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    submit();
    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    const answers = JSON.parse(axios.post.mock.calls[0][1].get('answers'));
    expect(answers[1].answer).toBe('Letters and symbols !!! are valid prose');
  });
});

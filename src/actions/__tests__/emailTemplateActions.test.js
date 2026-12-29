import { ENDPOINTS } from '../../utils/URL';

const testRunner = typeof jest === 'undefined' ? vi : jest;
const http = {
  get: testRunner.fn(),
  post: testRunner.fn(),
  put: testRunner.fn(),
  delete: testRunner.fn(),
};
const templateId = 'template-42';
const collectionUrl = `${ENDPOINTS.APIEndpoint()}/email-templates`;
const templateUrl = `${collectionUrl}/${templateId}`;
const defaultListUrl = `${collectionUrl}?sortBy=created_at&includeEmailContent=false`;
const templateData = Object.freeze({ name: 'Welcome', subject: 'Hello {{name}}' });
const template = Object.freeze({ _id: templateId, ...templateData });
const savedResponse = { success: true, template, message: 'Saved' };
const templates = [template];
const variables = Object.freeze({ name: 'Avery' });
const preview = { subject: 'Hello Avery', htmlContent: '<p>Welcome, Avery</p>' };
const validation = { isValid: true, errors: [] };
const user = { userid: 'user-1', email: 'owner@example.com', role: 'Owner' };
const signedInState = { auth: { user: { ...user, name: 'Site Owner' } } };
const requestor = { requestorId: user.userid, email: user.email, role: user.role };

const previewError = (message, errors = [], missing = []) => ({ message, errors, missing });
const validationError = (message, errors = []) => ({ message, errors });

const requests = [
  {
    name: 'fetchEmailTemplates',
    type: 'FETCH_EMAIL_TEMPLATES',
    method: 'get',
    request: [defaultListUrl],
    response: { success: true, templates, total: 1 },
    payload: templates,
    result: { templates, success: true },
    fallback: 'Failed to fetch email templates',
  },
  {
    name: 'fetchEmailTemplate',
    type: 'FETCH_EMAIL_TEMPLATE',
    args: [templateId],
    method: 'get',
    request: [templateUrl],
    response: savedResponse,
    payload: template,
    result: template,
    requiresTemplate: true,
    fallback: 'Failed to fetch email template',
    unsuccessful: 'Template not found',
  },
  {
    name: 'createEmailTemplate',
    type: 'CREATE_EMAIL_TEMPLATE',
    args: [templateData],
    method: 'post',
    request: [collectionUrl, templateData],
    response: savedResponse,
    payload: template,
    result: savedResponse,
    requiresTemplate: true,
    fallback: 'Failed to create email template',
  },
  {
    name: 'updateEmailTemplate',
    type: 'UPDATE_EMAIL_TEMPLATE',
    args: [templateId, templateData],
    method: 'put',
    request: [templateUrl, templateData],
    response: savedResponse,
    payload: template,
    result: savedResponse,
    requiresTemplate: true,
    fallback: 'Failed to update email template',
  },
  {
    name: 'deleteEmailTemplate',
    type: 'DELETE_EMAIL_TEMPLATE',
    args: [templateId],
    method: 'delete',
    request: [templateUrl],
    response: { success: true, message: 'Deleted' },
    payload: templateId,
    result: { success: true },
    fallback: 'Failed to delete email template',
  },
  {
    name: 'previewEmailTemplate',
    type: 'PREVIEW_EMAIL_TEMPLATE',
    args: [templateId, variables],
    method: 'post',
    request: [`${templateUrl}/preview`, { variables, requestor }],
    response: { success: true, preview },
    payload: preview,
    result: preview,
    fallback: 'Failed to preview email template',
    formatError: previewError,
  },
  {
    name: 'validateEmailTemplate',
    type: 'VALIDATE_EMAIL_TEMPLATE',
    args: [templateId],
    method: 'post',
    request: [`${templateUrl}/validate`, { requestor }],
    response: { success: true, ...validation },
    payload: validation,
    result: validation,
    fallback: 'Failed to validate email template',
    formatError: validationError,
  },
];

const payloadCreators = [
  ['setSearchTerm', 'SET_SEARCH_TERM', ['weekly update', '', null, undefined]],
  ['setPagination', 'SET_PAGINATION', [{ currentPage: 2, pageSize: 10 }, {}, null, undefined]],
  ['setFilters', 'SET_FILTERS', [{ category: 'reminder', isActive: false }, {}, null, undefined]],
];
const clearCreators = [
  ['clearEmailTemplateError', 'CLEAR_EMAIL_TEMPLATE_ERROR'],
  ['clearCurrentTemplate', 'CLEAR_CURRENT_TEMPLATE'],
];

let actions;
let dispatch;

beforeAll(async () => {
  testRunner.doMock('axios', () => ({ __esModule: true, default: http }));
  actions = await import('../emailTemplateActions');
});

beforeEach(() => {
  dispatch = testRunner.fn();
});

afterEach(() => {
  dispatch.mockReset();
  Object.values(http).forEach(mock => mock.mockReset());
});

afterAll(() => {
  testRunner.unmock('axios');
});

function run(name, args = [], state = signedInState) {
  return actions[name](...args)(dispatch, () => state);
}

function expectRequest(method, args) {
  Object.entries(http).forEach(([verb, mock]) => {
    expect(mock.mock.calls).toStrictEqual(verb === method ? [args] : []);
  });
}

function expectDispatch(type, outcome, payload) {
  expect(dispatch.mock.calls).toStrictEqual([
    [{ type: `${type}_START` }],
    [{ type: `${type}_${outcome}`, payload }],
  ]);
}

describe('synchronous email template actions', () => {
  describe.each(payloadCreators)('%s', (name, type, inputs) => {
    it.each(inputs)('returns the exact action for payload %j', payload => {
      expect(actions[name](payload)).toStrictEqual({ type, payload });
    });
  });

  it.each(clearCreators)('%s returns a type-only action', (name, type) => {
    expect(actions[name]()).toStrictEqual({ type });
  });
});

describe.each(requests)('$name', spec => {
  const { name, type, args, method, request, response, payload, result, fallback, formatError } =
    spec;

  it('dispatches START before the request and SUCCESS with the response payload', async () => {
    http[method].mockResolvedValueOnce({ data: response });

    await expect(run(name, args)).resolves.toStrictEqual(result);
    expectRequest(method, request);
    expectDispatch(type, 'SUCCESS', payload);
    expect(dispatch.mock.invocationCallOrder[0]).toBeLessThan(http[method].mock.invocationCallOrder[0]);
    expect(http[method].mock.invocationCallOrder[0]).toBeLessThan(dispatch.mock.invocationCallOrder[1]);
  });

  it.each([
    [
      'an HTTP response with a message',
      { response: { status: 422, data: { message: 'Invalid template' } }, message: 'HTTP error' },
      'Invalid template',
    ],
    [
      'an HTTP response without data',
      { response: { status: 503 }, message: 'Service unavailable' },
      'Service unavailable',
    ],
    ['a network error', new Error('Network unavailable'), 'Network unavailable'],
    ['a string rejection without a message field', 'Request aborted', fallback],
  ])('dispatches ERROR for %s', async (_, error, message) => {
    http[method].mockRejectedValueOnce(error);

    const pending = run(name, args);
    if (formatError) {
      const details = formatError(message);
      await expect(pending).rejects.toStrictEqual(details);
      expectDispatch(type, 'ERROR', details);
    } else {
      await expect(pending).rejects.toBe(error);
      expectDispatch(type, 'ERROR', message);
    }
    expectRequest(method, request);
  });

  it.each([
    [{ success: false, message: 'Request denied' }, 'Request denied'],
    [{ success: false }, spec.unsuccessful || fallback],
  ])('dispatches ERROR for an unsuccessful response %j', async (data, message) => {
    http[method].mockResolvedValueOnce({ data });

    const pending = run(name, args);
    if (formatError) {
      const details = formatError(message);
      await expect(pending).rejects.toStrictEqual(details);
      expectDispatch(type, 'ERROR', details);
    } else {
      await expect(pending).rejects.toThrow(new Error(message));
      expectDispatch(type, 'ERROR', message);
    }
    expectRequest(method, request);
  });

  it.each([null, undefined])('throws a TypeError for a %j rejection after START', async error => {
    http[method].mockRejectedValueOnce(error);

    await expect(run(name, args)).rejects.toThrow(TypeError);
    expect(dispatch.mock.calls).toStrictEqual([[{ type: `${type}_START` }]]);
  });
});

describe('fetchEmailTemplates query and response handling', () => {
  it.each([
    [
      { search: 'A+B & C/é', sortBy: 'name', includeEmailContent: true },
      'search=A%2BB+%26+C%2F%C3%A9&sortBy=name&includeEmailContent=true',
    ],
    [
      { search: null, sortBy: null, includeEmailContent: null },
      'includeEmailContent=false',
    ],
    [
      { search: '', sortBy: '', includeEmailContent: false },
      'includeEmailContent=false',
    ],
  ])('encodes the supplied options %j', async (options, query) => {
    http.get.mockResolvedValueOnce({ data: { success: true, templates: [] } });

    await expect(run('fetchEmailTemplates', [options])).resolves.toStrictEqual({
      templates: [],
      success: true,
    });
    expectRequest('get', [`${collectionUrl}?${query}`]);
    expectDispatch('FETCH_EMAIL_TEMPLATES', 'SUCCESS', []);
  });

  it.each([null, undefined, { _id: templateId }])(
    'normalizes a non-array templates result %j to an empty list',
    async data => {
      http.get.mockResolvedValueOnce({ data: { success: true, templates: data } });

      await expect(run('fetchEmailTemplates', [undefined])).resolves.toStrictEqual({
        templates: [],
        success: true,
      });
      expectRequest('get', [defaultListUrl]);
      expectDispatch('FETCH_EMAIL_TEMPLATES', 'SUCCESS', []);
    },
  );

  it('throws for a null options object before creating a thunk', () => {
    expect(() => actions.fetchEmailTemplates(null)).toThrow(TypeError);
    expectRequest();
  });
});

describe('missing template inputs and results', () => {
  it.each([null, undefined])('passes a %j ID through to the detail URL', async id => {
    http.get.mockResolvedValueOnce({ data: savedResponse });

    await expect(run('fetchEmailTemplate', [id])).resolves.toStrictEqual(template);
    expectRequest('get', [`${collectionUrl}/${id}`]);
    expectDispatch('FETCH_EMAIL_TEMPLATE', 'SUCCESS', template);
  });

  it.each([
    ['createEmailTemplate', 'post', collectionUrl, [], null, 'CREATE_EMAIL_TEMPLATE'],
    ['updateEmailTemplate', 'put', templateUrl, [templateId], undefined, 'UPDATE_EMAIL_TEMPLATE'],
  ])('%s forwards an absent body to Axios', async (name, method, url, args, body, type) => {
    const error = { response: { status: 400, data: { message: 'Template body required' } } };
    http[method].mockRejectedValueOnce(error);

    await expect(run(name, [...args, body])).rejects.toBe(error);
    expectRequest(method, [url, body]);
    expectDispatch(type, 'ERROR', 'Template body required');
  });

  it.each(requests.filter(spec => spec.requiresTemplate))(
    '$name rejects a successful response missing the template',
    async spec => {
      http[spec.method].mockResolvedValueOnce({ data: { success: true, template: null } });
      const message = spec.unsuccessful || spec.fallback;

      await expect(run(spec.name, spec.args)).rejects.toThrow(new Error(message));
      expectDispatch(spec.type, 'ERROR', message);
    },
  );

  it('rejects a successful preview response missing the preview data', async () => {
    http.post.mockResolvedValueOnce({ data: { success: true } });
    const failure = previewError('Failed to preview email template');

    await expect(run('previewEmailTemplate', [templateId])).rejects.toStrictEqual(failure);
    expectDispatch('PREVIEW_EMAIL_TEMPLATE', 'ERROR', failure);
  });
});

describe('preview and validation requestors', () => {
  const authenticatedRequests = [
    ['previewEmailTemplate', 'PREVIEW_EMAIL_TEMPLATE', 'preview', previewError],
    ['validateEmailTemplate', 'VALIDATE_EMAIL_TEMPLATE', 'validate', validationError],
  ];

  describe.each(authenticatedRequests)('%s', (name, type, operation, formatError) => {
    it.each([undefined, null, { email: 'owner@example.com' }])(
      'rejects an unauthenticated request with user %j before calling Axios',
      async currentUser => {
        const failure = formatError(`User authentication required to ${operation} templates`);

        await expect(run(name, [templateId], { auth: { user: currentUser } })).rejects.toStrictEqual(
          failure,
        );
        expectRequest();
        expectDispatch(type, 'ERROR', failure);
      },
    );
  });

  it.each([
    ['default variables', undefined, {}],
    ['explicit null variables', null, null],
  ])('sends %s in the preview body', async (_, value, expectedVariables) => {
    http.post.mockResolvedValueOnce({ data: { success: true, preview } });

    await expect(run('previewEmailTemplate', [templateId, value])).resolves.toStrictEqual(preview);
    expectRequest('post', [`${templateUrl}/preview`, { variables: expectedVariables, requestor }]);
    expectDispatch('PREVIEW_EMAIL_TEMPLATE', 'SUCCESS', preview);
  });

  it('includes validation errors and missing variables from a preview HTTP error', async () => {
    const failure = {
      message: 'Missing template values',
      errors: ['Subject is missing'],
      missing: ['name'],
    };
    http.post.mockRejectedValueOnce({ response: { status: 422, data: failure } });

    await expect(run('previewEmailTemplate', [templateId, variables])).rejects.toStrictEqual(failure);
    expectDispatch('PREVIEW_EMAIL_TEMPLATE', 'ERROR', failure);
  });

  it.each([
    [
      { isValid: false, errors: ['Subject is required'] },
      { isValid: false, errors: ['Subject is required'] },
    ],
    [{ isValid: null, errors: null }, { isValid: false, errors: [] }],
    [{}, { isValid: false, errors: [] }],
  ])('normalizes validation data %j', async (data, expected) => {
    http.post.mockResolvedValueOnce({ data: { success: true, ...data } });

    await expect(run('validateEmailTemplate', [templateId])).resolves.toStrictEqual(expected);
    expectRequest('post', [`${templateUrl}/validate`, { requestor }]);
    expectDispatch('VALIDATE_EMAIL_TEMPLATE', 'SUCCESS', expected);
  });

  it('includes validation errors from a validation HTTP error', async () => {
    const failure = { message: 'Template is invalid', errors: ['Unclosed tag'] };
    http.post.mockRejectedValueOnce({ response: { status: 422, data: failure } });

    await expect(run('validateEmailTemplate', [templateId])).rejects.toStrictEqual(failure);
    expectDispatch('VALIDATE_EMAIL_TEMPLATE', 'ERROR', failure);
  });
});

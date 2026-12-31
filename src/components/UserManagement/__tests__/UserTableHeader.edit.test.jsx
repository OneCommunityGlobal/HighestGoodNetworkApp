import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import thunk from 'redux-thunk';
import { disableEditUserInfo, enableEditUserInfo } from '../../../actions/userManagement';
import { enableUserInfoEditReducer } from '../../../reducers/allUserProfilesReducer';
import { FIRST_NAME } from '../../../languages/en/ui';
import UserTableHeader from '../UserTableHeader';

vi.mock('../../../utils/userTableDataPermissions', () => ({
  default: () => false,
}));

describe('UserTableHeader editing', () => {
  const ownerAuthUser = { role: 'Owner' };
  it.each([false, true])(
    'finishes editing with a dispatch-bound callback (darkMode=%s)',
    async darkMode => {
      const store = createStore(
        combineReducers({ userProfileEdit: enableUserInfoEditReducer }),
        applyMiddleware(thunk),
      );
      const dispatch = vi.spyOn(store, 'dispatch');
      render(
        <Provider store={store}>
          <table>
            <thead>
              <UserTableHeader
                authUser={ownerAuthUser}
                roleSearchText=""
                darkMode={darkMode}
                enableEditUserInfo={value => store.dispatch(enableEditUserInfo(value))}
                disableEditUserInfo={value => store.dispatch(disableEditUserInfo(value))}
              />
            </thead>
          </table>
        </Provider>,
      );

      const firstNameHeader = screen.getByRole('columnheader', { name: FIRST_NAME });
      fireEvent.click(within(firstNameHeader).getByRole('img', { hidden: true }));
      expect(store.getState().userProfileEdit.editable.first).toBe(0);
      dispatch.mockClear();

      fireEvent.click(within(firstNameHeader).getByRole('img', { hidden: true }));

      await waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1));
      expect(store.getState().userProfileEdit.editable.first).toBe(1);
      expect(dispatch).toHaveBeenCalledWith(expect.any(Function));
      expect(within(firstNameHeader).getByRole('img', { hidden: true })).toHaveAttribute(
        'data-icon',
        'pen-to-square',
      );
    },
  );
});

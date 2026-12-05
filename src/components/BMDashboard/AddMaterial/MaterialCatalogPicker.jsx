import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import Select, { createFilter } from 'react-select';
import { Button } from 'reactstrap';
import { useDispatch, useSelector } from 'react-redux';
import { fetchMaterialTypes } from '../../../actions/bmdashboard/invTypeActions';
import { getReactSelectStyles } from '../ItemList/selectStyles';

const filterOption = createFilter({ ignoreCase: true, ignoreAccents: false, trim: true });

export const normalizeMaterialName = name =>
  name
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

export default function MaterialCatalogPicker({
  id,
  selectedId,
  onSelect,
  onCreate,
  onBlur,
  disabled,
  invalid,
  errorId,
  selectRef,
}) {
  const dispatch = useDispatch();
  const { items, status } = useSelector(state => state.bmInvTypes.materialCatalog);
  const darkMode = useSelector(state => state.theme?.darkMode);
  const [query, setQuery] = useState('');
  const menuOpen = useRef(false);
  const handledEscape = useRef(false);
  const options = items.map(material => ({ value: material._id, label: material.name }));
  const loading = status === 'idle' || status === 'loading';
  const queryName = query.trim();
  const hasMatch = items.some(
    item => normalizeMaterialName(item.name) === normalizeMaterialName(queryName),
  );
  const canCreate = status === 'ready' && queryName && !hasMatch && !disabled;
  const selectStyles = getReactSelectStyles(darkMode);
  if (canCreate) {
    const menuStyle = selectStyles.menu;
    // Keep the open menu in the layout so it cannot cover the creation action.
    selectStyles.menu = base => ({ ...menuStyle(base), position: 'static' });
  }

  useEffect(() => {
    setQuery('');
  }, [selectedId]);

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- relay the combobox Escape event only
    <fieldset
      className="border-0 p-0 m-0"
      onKeyUp={event => {
        if (event.key === 'Escape' && handledEscape.current) {
          // The combobox handled Escape on keydown. Keep the parent dialog open.
          handledEscape.current = false;
          event.stopPropagation();
        }
      }}
    >
      <Select
        ref={selectRef}
        inputId={id}
        options={options}
        value={options.find(option => option.value === selectedId) || null}
        inputValue={query}
        onInputChange={(value, { action }) => {
          if (action === 'input-change') setQuery(value);
        }}
        onChange={option => {
          setQuery('');
          onSelect(option?.value || '');
        }}
        filterOption={filterOption}
        onBlur={onBlur}
        onMenuOpen={() => {
          menuOpen.current = true;
        }}
        onMenuClose={() => {
          menuOpen.current = false;
        }}
        onKeyDown={event => {
          if (event.key === 'Escape') handledEscape.current = menuOpen.current;
        }}
        tabSelectsValue={false}
        isClearable
        isLoading={loading}
        isDisabled={disabled}
        aria-invalid={invalid}
        aria-errormessage={invalid ? errorId : undefined}
        placeholder="Search material catalog…"
        noOptionsMessage={() => {
          if (status === 'error') return 'Catalog unavailable';
          return queryName ? 'No matching materials' : 'No materials in the catalog';
        }}
        styles={selectStyles}
        maxMenuHeight={180}
      />
      {loading && <output className="d-block mb-3">Loading material catalog…</output>}
      {status === 'error' && (
        <div className="mt-2">
          <p role="alert">Could not load the material catalog.</p>
          <Button
            type="button"
            outline
            onClick={() => dispatch(fetchMaterialTypes({ reportError: false }))}
          >
            Retry catalog search
          </Button>
        </div>
      )}
      {canCreate && (
        <Button
          type="button"
          color="primary"
          outline
          className="mt-2"
          onMouseDown={event => {
            // Keep the menu open until the click so the button stays under the pointer.
            if (event.button === 0 && menuOpen.current) event.preventDefault();
          }}
          onClick={() => {
            onCreate(queryName);
          }}
        >
          Add New Material
        </Button>
      )}
    </fieldset>
  );
}

MaterialCatalogPicker.propTypes = {
  id: PropTypes.string.isRequired,
  selectedId: PropTypes.string.isRequired,
  onSelect: PropTypes.func.isRequired,
  onCreate: PropTypes.func.isRequired,
  onBlur: PropTypes.func,
  disabled: PropTypes.bool,
  invalid: PropTypes.bool,
  errorId: PropTypes.string,
  selectRef: PropTypes.shape({ current: PropTypes.object }),
};

import PropTypes from 'prop-types';

const foodCategories = [
  'Vegetables',
  'Grains & Legumes',
  'Dairy',
  'Oils & Condiments',
  'Preserved Foods',
];

export default function FoodCategorySelect({ id, value, onChange, className }) {
  return (
    <div className={className}>
      <label htmlFor={id}>Food category</label>
      <select id={id} name="foodCategory" value={value} onChange={onChange}>
        <option value="">Uncategorized</option>
        {foodCategories.map(category => (
          <option key={category} value={category}>
            {category}
          </option>
        ))}
      </select>
    </div>
  );
}

FoodCategorySelect.propTypes = {
  id: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  className: PropTypes.string.isRequired,
};

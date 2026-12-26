import React from 'react';
import PropTypes from 'prop-types';
import { formatCookTime, formatOnsitePercentage } from './recipeMetadata';
import styles from './RecipeCard.module.css';

const RecipeCard = ({ recipe, onViewDetails }) => {
  const getDifficultyColor = difficulty => {
    switch (difficulty) {
      case 'Easy':
        return styles.difficultyEasy;
      case 'Medium':
        return styles.difficultyMedium;
      case 'Hard':
        return styles.difficultyHard;
      default:
        return '';
    }
  };

  return (
    <div className={styles.recipeCard}>
      {/* Recipe Name */}
      <h3 className={styles.recipeName}>{recipe.name}</h3>

      {/* Type/Category */}
      <div className={styles.recipeType}>{recipe.type}</div>

      {/* Description */}
      <p className={styles.recipeDescription}>{recipe.description}</p>

      {/* Recipe Details */}
      <div className={styles.recipeDetails}>
        <span>⏱️ {formatCookTime(recipe.timeToCook)}</span>
        <span>🍽️ {recipe.servings} servings</span>
        <span className={getDifficultyColor(recipe.difficulty)}>{recipe.difficulty}</span>
      </div>

      {/* User Tags */}
      <div className={styles.tagsContainer}>
        {recipe.tags.map(tag => (
          <span key={tag} className={styles.userTag}>
            {tag}
          </span>
        ))}
      </div>

      {/* Special Tags */}
      <div className={styles.specialTags}>
        {recipe.hasPriorityIngredients && (
          <span className={styles.priorityTag}>⭐ Priority Ingredients</span>
        )}
        <span className={styles.onsiteTag}>
          🌱 {formatOnsitePercentage(recipe.onsitePercentage)}
        </span>
      </div>

      {/* View Button */}
      <button className={styles.viewButton} onClick={() => onViewDetails(recipe._id || recipe.id)}>
        View Recipe
      </button>
    </div>
  );
};

RecipeCard.propTypes = {
  recipe: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    _id: PropTypes.string,
    name: PropTypes.string.isRequired,
    type: PropTypes.string.isRequired,
    description: PropTypes.string.isRequired,
    timeToCook: PropTypes.number,
    servings: PropTypes.number.isRequired,
    difficulty: PropTypes.string.isRequired,
    tags: PropTypes.arrayOf(PropTypes.string),
    hasPriorityIngredients: PropTypes.bool,
    onsitePercentage: PropTypes.number,
  }).isRequired,
  onViewDetails: PropTypes.func.isRequired,
};

export default RecipeCard;

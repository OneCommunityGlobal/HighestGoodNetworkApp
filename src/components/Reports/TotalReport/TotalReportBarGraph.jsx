import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { useSelector } from 'react-redux';
import styles from './TotalReportBarGraph.module.css';

const getBarColor = (isComparisonChart, darkMode) => {
  if (isComparisonChart) {
    return darkMode ? '#f59e0b' : '#d97706';
  }
  return darkMode ? '#4a90e2' : '#5b6ee1';
};

const getAxisFontSize = containerWidth => {
  if (containerWidth <= 380) return 8;
  if (containerWidth <= 600) return 9;
  return 11;
};

function TotalReportBarGraph({ barData, range, idSuffix = '', fallbackLabel = '' }) {
  const svgId = `svg-container-${range}${idSuffix}`;
  const darkMode = useSelector(state => state.theme.darkMode);
  const containerRef = useRef(null);
  const isComparisonChart = idSuffix.includes('compare');
  const barColor = getBarColor(isComparisonChart, darkMode);
  const aboveBarLabelColor = darkMode ? '#f8fafc' : '#1f2937';
  const insideLabelMinHeight = 34;

  const getReadableLabel = label => {
    const text = label === null || label === undefined ? '' : String(label);
    if (!text || text.includes('NaN') || text === 'Invalid Date') {
      return fallbackLabel || 'Selected date range';
    }
    return text;
  };

  useEffect(() => {
    if (!barData?.length) return undefined;

    const drawChart = () => {
      const container = containerRef.current;
      if (!container) return;

      const normalizedData = barData
        .map(item => ({
          ...item,
          label: getReadableLabel(item.label),
          value: Number(item.value) || 0,
        }))
        .sort((a, b) =>
          String(a.label).localeCompare(String(b.label), undefined, { numeric: true }),
        );

      const containerWidth = container.getBoundingClientRect().width;
      if (!containerWidth) return;

      const containerHeight = containerWidth;
      const margin = { top: 20, right: 12, bottom: 76, left: 24 };
      const width = Math.max(1, containerWidth - margin.left - margin.right);
      const height = Math.max(1, containerHeight - margin.top - margin.bottom);
      const maxValue = Math.max(1, ...normalizedData.map(item => item.value));
      const axisFontSize = getAxisFontSize(containerWidth);

      const svg = d3
        // eslint-disable-next-line testing-library/no-node-access
        .select(`#${svgId}`)
        .attr('viewBox', `0 0 ${containerWidth} ${containerHeight}`)
        .attr('preserveAspectRatio', 'xMidYMid meet')
        .attr('width', '100%')
        .attr('height', '100%');

      svg.selectAll('*').remove();

      const chart = svg.append('g').attr('transform', `translate(${margin.left}, ${margin.top})`);
      const xScale = d3
        .scaleBand()
        .domain(normalizedData.map(item => item.label))
        .range([0, width])
        .padding(0.35);
      const yScale = d3
        .scaleLinear()
        .domain([0, maxValue])
        .range([height, 0]);

      normalizedData.forEach(item => {
        const value = item.value;
        const x = xScale(item.label);
        const y = yScale(value);
        const barHeight = height - y;
        const bandwidth = xScale.bandwidth();
        const label = String(item.value);
        const maxFontSize = containerWidth <= 380 ? 9 : 12;
        const valueFontSize = Math.min(maxFontSize, Math.max(7, bandwidth * 0.42));
        const labelFitsBar =
          valueFontSize >= 8 && label.length * valueFontSize * 0.62 <= bandwidth;

        const bar = chart
          .append('rect')
          .attr('class', styles.bar)
          .attr('x', x)
          .attr('y', y)
          .attr('width', bandwidth)
          .attr('height', barHeight)
          .attr('fill', barColor);

        bar.append('title').text(`${item.label}: ${label}`);

        if (labelFitsBar) {
          const labelInsideBar = barHeight >= Math.max(valueFontSize + 4, insideLabelMinHeight);
          const labelY = labelInsideBar ? y + barHeight / 2 : y - 5;
          const labelColor = labelInsideBar ? 'white' : aboveBarLabelColor;
          chart
            .append('text')
            .attr('class', 'bar-value')
            .attr('x', x + bandwidth / 2)
            .attr('y', labelY)
            .attr('text-anchor', 'middle')
            .style('fill', labelColor)
            .style('font-size', `${valueFontSize}px`)
            .style('font-weight', 'bold')
            .text(label);
        }
      });

      const minTickSpacing = containerWidth <= 500 ? 34 : 48;
      const maxVisibleTicks = Math.max(2, Math.floor(width / minTickSpacing));
      const tickInterval = Math.max(1, Math.ceil(normalizedData.length / maxVisibleTicks));
      const tickValues = normalizedData
        .filter((_, index) => index % tickInterval === 0 || index === normalizedData.length - 1)
        .map(item => item.label);

      chart
        .append('g')
        .attr('transform', `translate(0, ${height})`)
        .call(d3.axisBottom(xScale).tickValues(tickValues))
        .selectAll('text')
        .attr('transform', 'rotate(-35)')
        .attr('dx', '-0.45em')
        .attr('dy', '0.25em')
        .attr('text-anchor', 'end')
        .style('font-size', `${axisFontSize}px`)
        .style('fill', darkMode ? 'white' : 'black');
    };

    drawChart();
    window.addEventListener('resize', drawChart);
    return () => window.removeEventListener('resize', drawChart);
  }, [barData, barColor, aboveBarLabelColor, darkMode, fallbackLabel, svgId]);

  return (
    <div ref={containerRef} className={styles.svgContainer}>
      <svg id={svgId} className={styles.svgChart} />
    </div>
  );
}

export default TotalReportBarGraph;
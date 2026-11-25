import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { useSelector } from 'react-redux';
import styles from './TotalReportBarGraph.module.css';

function TotalReportBarGraph({
  barData,
  range,
  idSuffix = '',
  fallbackLabel = '',
}) {
  const svgId = `svg-container-${range}${idSuffix}`;
  const darkMode = useSelector(state => state.theme.darkMode);
  const containerRef = useRef(null);
  const isComparisonChart = idSuffix.includes('compare');
  const barColor = isComparisonChart
    ? darkMode
      ? '#f59e0b'
      : '#d97706'
    : darkMode
      ? '#4a90e2'
      : '#5b6ee1';
  const aboveBarLabelColor = darkMode ? '#f8fafc' : '#1f2937';
  const insideLabelMinHeight = 34;

  const getReadableLabel = label => {
    const text = label === null || label === undefined ? '' : String(label);
    if (!text || text.includes('NaN') || text === 'Invalid Date') {
      return fallbackLabel || 'Selected date range';
    }
    return text;
  };

<<<<<<< HEAD
  const drawChart = (data, darkmode) => {
    const normalizedData = data
      .map(item => ({
        ...item,
        label: getReadableLabel(item.label),
        value: Number.isNaN(Number(item.value)) ? 0 : Number(item.value),
      }))
      .sort((a, b) => (a.label > b.label ? 1 : -1));

    const container = containerRef.current;
    const { width: containerWidth } = container.getBoundingClientRect();
    const containerHeight = Math.max(containerWidth * 0.75, 320);

    const margin = { top: 10, right: 8, bottom: 100, left: 20 };
    const width = containerWidth - margin.left - margin.right;
    const height = containerHeight - margin.top - margin.bottom;

    const maxValue = Math.max(...normalizedData.map(d => d.value), 1);

    const svg = d3
      // eslint-disable-next-line testing-library/no-node-access
      .select(`#${svgId}`)
      .attr('viewBox', `0 0 ${containerWidth} ${containerHeight}`) // Make SVG responsive
      .attr('preserveAspectRatio', 'xMidYMid meet') // Preserve aspect ratio
      .attr('width', '100%')
      .attr('height', '100%');

    svg.selectAll('*').remove();

    const chart = svg
      .append('g')
      .attr('transform', `translate(${margin.left}, ${margin.top})`);

    const xScale = d3
      .scaleBand()
      .domain(normalizedData.map(d => d.label))
      .range([0, width])
      .padding(0.4);

    const yScale = d3
      .scaleLinear()
      .domain([0, maxValue])
      .range([height, 0]);

    normalizedData.forEach(d => {
      const x = xScale(d.label);
      const barHeight = height - yScale(d.value);
      const y = yScale(d.value);
      const labelFitsInside = barHeight >= insideLabelMinHeight;

      chart
        .append('rect')
        .attr('x', x)
        .attr('y', y)
        .attr('width', xScale.bandwidth())
        .attr('height', barHeight)
        .attr('fill', barColor);

      chart
        .append('text')
        .attr('x', x + xScale.bandwidth() / 2)
        .attr('y', labelFitsInside ? y + barHeight / 2 : Math.max(y - 8, 14))
        .attr('text-anchor', 'middle')
        .attr('dominant-baseline', labelFitsInside ? 'middle' : 'baseline')
        .style('fill', labelFitsInside ? 'white' : aboveBarLabelColor)
        .style('font-size', '24px')
        .style('font-weight', 'bold')
        .text(d.value > 0 ? d.value : '');
    });

    chart
      .append('g')
      .attr('transform', `translate(0, ${height})`)
      .call(d3.axisBottom(xScale))
      .selectAll('text')
      .attr('dy', '1em')
      .style('text-anchor', 'middle')
      .style('font-size', '14px')
      .style('fill', 'black')
      .style('fill', darkmode ? 'white' : 'black');
  };

=======
>>>>>>> 118157dbe (fix: address TotalProjectReport PR review feedback)
  useEffect(() => {
    if (!barData?.length) return undefined;

<<<<<<< HEAD
=======
    const isComparisonChart = idSuffix.includes('compare');
    let barColor = '#5b6ee1';
    if (darkMode) barColor = '#4a90e2';
    if (isComparisonChart) {
      barColor = darkMode ? '#f59e0b' : '#d97706';
    }
    const aboveBarLabelColor = darkMode ? '#f8fafc' : '#1f2937';
    const insideLabelMinHeight = 34;

>>>>>>> a65c8ded9 (refactor: simplify chart label conditionals)
    const drawChart = () => {
      const container = containerRef.current;
      if (!container) return;

      const sortedData = [...barData].sort((a, b) =>
        String(a.label).localeCompare(String(b.label), undefined, { numeric: true }),
      );
      const containerWidth = container.getBoundingClientRect().width;
      if (!containerWidth) return;

      const containerHeight = containerWidth;
      const margin = { top: 20, right: 12, bottom: 76, left: 24 };
      const width = Math.max(1, containerWidth - margin.left - margin.right);
      const height = Math.max(1, containerHeight - margin.top - margin.bottom);
<<<<<<< HEAD
      const maxValue = Math.max(1, ...sortedData.map(item => Number(item.value) || 0));
      const axisFontSize = containerWidth <= 380 ? 8 : containerWidth <= 600 ? 9 : 11;
=======
      const maxValue = Math.max(1, ...normalizedData.map(item => item.value));
      let axisFontSize = 11;
      if (containerWidth <= 600) axisFontSize = 9;
      if (containerWidth <= 380) axisFontSize = 8;
>>>>>>> a65c8ded9 (refactor: simplify chart label conditionals)

      const svg = d3
        // eslint-disable-next-line testing-library/no-node-access
        .select(`#${svgId}`)
        .attr('viewBox', `0 0 ${containerWidth} ${containerHeight}`)
        .attr('preserveAspectRatio', 'xMidYMid meet')
        .attr('width', '100%')
        .attr('height', '100%');

      svg.selectAll('*').remove();

      const chart = svg
        .append('g')
        .attr('transform', `translate(${margin.left}, ${margin.top})`);
      const xScale = d3
        .scaleBand()
        .domain(sortedData.map(item => item.label))
        .range([0, width])
        .padding(0.35);
      const yScale = d3
        .scaleLinear()
        .domain([0, maxValue])
        .range([height, 0]);
      const colorScale = d3
        .scaleLinear()
        .domain([0, maxValue])
        .range(darkMode ? ['#4a90e2', '#003366'] : ['#f5a3a3', '#c3b6f7']);

      sortedData.forEach(item => {
        const value = Number(item.value) || 0;
        const x = xScale(item.label);
        const y = yScale(value);
        const barHeight = height - y;
        const bandwidth = xScale.bandwidth();
        const label = String(item.value);
        const valueFontSize = Math.min(containerWidth <= 380 ? 9 : 12, Math.max(7, bandwidth * 0.42));
        const labelFitsBar =
<<<<<<< HEAD
          valueFontSize >= 8 && label.length * valueFontSize * 0.62 <= bandwidth;
=======
          item.value > 0 &&
          valueFontSize >= 8 &&
          label.length * valueFontSize * 0.62 <= bandwidth;
        const labelInsideBar =
          barHeight >= Math.max(insideLabelMinHeight, valueFontSize + 4);
        let valueLabelColor = aboveBarLabelColor;
        if (labelInsideBar && darkMode) valueLabelColor = 'white';
        else if (labelInsideBar) valueLabelColor = '#1f2937';
>>>>>>> a65c8ded9 (refactor: simplify chart label conditionals)

        const bar = chart
          .append('rect')
          .attr('class', styles.bar)
          .attr('x', x)
          .attr('y', y)
          .attr('width', bandwidth)
          .attr('height', barHeight)
          .attr('fill', colorScale(value));

        bar.append('title').text(`${item.label}: ${label}`);

        if (labelFitsBar) {
          const labelInsideBar = barHeight >= valueFontSize + 4;
          chart
            .append('text')
            .attr('class', 'bar-value')
            .attr('x', x + bandwidth / 2)
            .attr('y', labelInsideBar ? y + barHeight / 2 : y - 5)
            .attr('text-anchor', 'middle')
<<<<<<< HEAD
            .style('fill', darkMode ? 'white' : 'black')
=======
            .attr('dominant-baseline', labelInsideBar ? 'middle' : 'baseline')
            .style('fill', valueLabelColor)
>>>>>>> a65c8ded9 (refactor: simplify chart label conditionals)
            .style('font-size', `${valueFontSize}px`)
            .style('font-weight', 'bold')
            .text(label);
        }
      });

      const maxVisibleTicks = Math.max(2, Math.floor(width / (containerWidth <= 500 ? 34 : 48)));
      const tickInterval = Math.max(1, Math.ceil(sortedData.length / maxVisibleTicks));
      const tickValues = sortedData
        .filter((_, index) => index % tickInterval === 0 || index === sortedData.length - 1)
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
  }, [barData, darkMode, svgId]);

  return (
    <div ref={containerRef} className={styles.svgContainer}>
      <svg id={svgId} className={styles.svgChart} />
    </div>
  );
}

export default TotalReportBarGraph;

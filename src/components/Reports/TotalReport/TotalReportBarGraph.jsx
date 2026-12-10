import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { useSelector } from 'react-redux';
import styles from './TotalReportBarGraph.module.css';

const getBarColor = (isComparisonChart, darkMode) => {
  if (isComparisonChart) {
    return darkMode ? '#f59e0b' : '#b45309';
  }
  return darkMode ? '#2563eb' : '#3f51b5';
};

const getInsideBarTextColor = (isComparisonChart, darkMode) => {
  if (isComparisonChart && darkMode) {
    return '#111827';
  }
  return '#ffffff';
};

const getAxisFontSize = containerWidth => {
  if (containerWidth <= 360) return 10;
  if (containerWidth <= 560) return 11;
  return 12;
};

const getValueFontSize = (containerWidth, bandwidth) => {
  let baseSize = 15;
  if (containerWidth <= 360) {
    baseSize = 11;
  } else if (containerWidth <= 560) {
    baseSize = 13;
  }
  if (bandwidth > 0 && bandwidth < 32) {
    return Math.max(10, Math.min(baseSize, Math.floor(bandwidth * 0.55)));
  }
  return baseSize;
};

const getReadableLabel = (label, fallbackLabel) => {
  const text = label === null || label === undefined ? '' : String(label);
  if (!text || text.includes('NaN') || text === 'Invalid Date') {
    return fallbackLabel || 'Selected date range';
  }
  return text;
};

function TotalReportBarGraph({ barData, range, idSuffix = '', fallbackLabel = '' }) {
  const svgId = `svg-container-${range}${idSuffix}`;
  const darkMode = useSelector(state => state.theme.darkMode);
  const containerRef = useRef(null);
  const isComparisonChart = idSuffix.includes('compare');
  const barColor = getBarColor(isComparisonChart, darkMode);
  const insideBarLabelColor = getInsideBarTextColor(isComparisonChart, darkMode);
  const aboveBarLabelColor = darkMode ? '#f8fafc' : '#1f2937';
  const insideLabelMinHeight = 26;

  useEffect(() => {
    if (!barData?.length) return undefined;

    const drawChart = () => {
      const container = containerRef.current;
      if (!container) return;

      const normalizedData = barData
        .map(item => ({
          label: getReadableLabel(item.label, fallbackLabel),
          value: Number.isNaN(Number(item.value)) ? 0 : Number(item.value),
        }))
        .sort((a, b) =>
          String(a.label).localeCompare(String(b.label), undefined, { numeric: true }),
        );

      const measuredWidth = container.getBoundingClientRect().width || container.clientWidth || 0;
      const containerWidth = measuredWidth > 0 ? measuredWidth : 500;
      const containerHeight = Math.max(Math.round(containerWidth * 0.72), 260);

      const axisFontSize = getAxisFontSize(containerWidth);
      const maxTickLen = Math.max(...normalizedData.map(item => item.label.length), 4);
      const roughBandwidth = (containerWidth - 48) / Math.max(normalizedData.length, 1);
      const estimatedTickWidth = maxTickLen * axisFontSize * 0.65 + 10;
      const shouldRotateTicks = roughBandwidth < estimatedTickWidth;

      const margin = {
        top: 28,
        right: 16,
        bottom: shouldRotateTicks
          ? Math.min(115, Math.max(58, Math.ceil(maxTickLen * axisFontSize * 0.55) + 22))
          : 40,
        left: 28,
      };
      const width = Math.max(1, containerWidth - margin.left - margin.right);
      const height = Math.max(1, containerHeight - margin.top - margin.bottom);
      const maxValue = Math.max(1, ...normalizedData.map(item => item.value));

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
        .domain(normalizedData.map(item => item.label))
        .range([0, width])
        .padding(0.24);

      const yScale = d3
        .scaleLinear()
        .domain([0, maxValue])
        .range([height, 0]);

      const bandwidth = xScale.bandwidth();
      const valueFontSize = getValueFontSize(containerWidth, bandwidth);
      let lastAboveLabelRightEdge = -Infinity;

      normalizedData.forEach(d => {
        const x = xScale(d.label);
        const y = yScale(d.value);
        const barHeight = Math.max(0, height - y);

        const bar = chart
          .append('rect')
          .attr('class', styles.bar)
          .attr('x', x)
          .attr('y', y)
          .attr('width', bandwidth)
          .attr('height', barHeight)
          .attr('fill', barColor);

        bar.append('title').text(`${d.label}: ${d.value}`);

        if (d.value <= 0) return;

        const labelText = String(d.value);
        const estimatedLabelWidth = labelText.length * valueFontSize * 0.62;
        const labelFitsInside =
          barHeight >= Math.max(valueFontSize + 10, insideLabelMinHeight) &&
          estimatedLabelWidth <= bandwidth - 6;

        if (labelFitsInside) {
          chart
            .append('text')
            .attr('data-value-label', 'true')
            .attr('data-placement', 'inside')
            .attr('x', x + bandwidth / 2)
            .attr('y', y + barHeight / 2)
            .attr('text-anchor', 'middle')
            .attr('dominant-baseline', 'middle')
            .style('fill', insideBarLabelColor)
            .style('font-size', `${valueFontSize}px`)
            .style('font-weight', '700')
            .text(labelText);
          return;
        }

        const centerX = x + bandwidth / 2;
        const labelLeft = centerX - estimatedLabelWidth / 2;
        const labelRight = centerX + estimatedLabelWidth / 2;

        if (labelLeft < lastAboveLabelRightEdge + 4) {
          return;
        }
        lastAboveLabelRightEdge = labelRight;

        chart
          .append('text')
          .attr('data-value-label', 'true')
          .attr('data-placement', 'above')
          .attr('x', centerX)
          .attr('y', Math.max(y - 6, -margin.top + valueFontSize + 2))
          .attr('text-anchor', 'middle')
          .attr('dominant-baseline', 'baseline')
          .style('fill', aboveBarLabelColor)
          .style('font-size', `${valueFontSize}px`)
          .style('font-weight', '700')
          .text(labelText);
      });

      const minTickSpacing = shouldRotateTicks ? axisFontSize * 1.8 : estimatedTickWidth;
      const tickStep = Math.max(1, Math.ceil(minTickSpacing / Math.max(xScale.step(), 1)));
      const lastIndex = normalizedData.length - 1;
      const visibleTicks = normalizedData
        .map(item => item.label)
        .filter((_, idx) => {
          if (idx === lastIndex) return true;
          return idx % tickStep === 0 && lastIndex - idx >= tickStep;
        });

      const xAxisGroup = chart
        .append('g')
        .attr('class', 'x-axis')
        .attr('transform', `translate(0, ${height})`)
        .call(d3.axisBottom(xScale).tickValues(visibleTicks));

      const xAxisText = xAxisGroup
        .selectAll('text')
        .style('font-size', `${axisFontSize}px`)
        .style('fill', darkMode ? '#f8fafc' : '#1f2937');

      if (shouldRotateTicks) {
        xAxisText
          .attr('transform', 'rotate(-40)')
          .attr('dx', '-0.6em')
          .attr('dy', '0.25em')
          .style('text-anchor', 'end');
      } else {
        xAxisText.attr('dy', '1em').style('text-anchor', 'middle');
      }
    };

    drawChart();

    window.addEventListener('resize', drawChart);
    let observer;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(drawChart);
      observer.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener('resize', drawChart);
      if (observer) {
        observer.disconnect();
      }
    };
  }, [barData, darkMode, fallbackLabel, barColor, insideBarLabelColor, aboveBarLabelColor, svgId]);

  return (
    <div ref={containerRef} className={styles.svgContainer}>
      <svg
        id={svgId}
        className={styles.svgChart}
        role="img"
        aria-label={`Bar chart by ${range}`}
      />
    </div>
  );
}

export default TotalReportBarGraph;

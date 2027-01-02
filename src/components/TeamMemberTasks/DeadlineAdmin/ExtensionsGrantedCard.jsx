import { useEffect, useState } from 'react';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import SummaryCard from './SummaryCard';

export const EXTENSIONS_INFO_TEXT =
  "Counts each time this week (Sunday to Saturday, Pacific Time) that a task's estimated hours were increased. Two increases on one task count as two. Lowering hours does not count.";

function ExtensionsGrantedCard() {
  const [count, setCount] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    axios
      .get(ENDPOINTS.TASK_EXTENSIONS_THIS_WEEK())
      .then(response => {
        if (active) setCount(response.data.count);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <SummaryCard
      id="extensions-granted-info"
      variant="extensions"
      title="Extensions Granted This Week"
      info={EXTENSIONS_INFO_TEXT}
      count={count}
      failed={failed}
      caption="Granted this week"
    />
  );
}

export default ExtensionsGrantedCard;

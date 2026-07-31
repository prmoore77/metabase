import { useMemo } from "react";
import { t } from "ttag";

import { useSetting } from "metabase/common/hooks";
import { useSelector } from "metabase/redux";
import { getUserIsAdmin } from "metabase/selectors/user";

import { AiItem } from "./items/AiItem";
import { AlertItem } from "./items/AlertItem";
import { DashboardItem } from "./items/DashboardItem";
import { DataStudioItem } from "./items/DataStudioItem";
import { DatabaseItem } from "./items/DatabaseItem";
import { InviteItem } from "./items/InviteItem";
import { PermissionsItem } from "./items/PermissionsItem";
import { QueryItem } from "./items/QueryItem";
import type { ChecklistItemGroup } from "./types";

export const useChecklistItems = () => {
  const isAdmin = useSelector(getUserIsAdmin);
  const areAiFeaturesEnabled = useSetting("ai-features-enabled?") !== false;

  return useMemo<ChecklistItemGroup[]>(() => {
    const groups: ChecklistItemGroup[] = [];

    if (isAdmin) {
      const setupGroup: ChecklistItemGroup = {
        title: t`Set things up`,
        items: [
          { value: "database", Component: DatabaseItem },
          { value: "invite", Component: InviteItem },
          ...(areAiFeaturesEnabled
            ? [{ value: "ai" as const, Component: AiItem }]
            : []),
        ],
      };

      groups.push(setupGroup);
    }

    const exploreGroup: ChecklistItemGroup = {
      title: t`Explore your data`,
      items: [
        { value: "query", Component: QueryItem },
        { value: "dashboard", Component: DashboardItem },
        { value: "alert", Component: AlertItem },
        { value: "data-studio", Component: DataStudioItem },
        { value: "permissions", Component: PermissionsItem },
      ],
    };

    return groups.concat(exploreGroup);
  }, [isAdmin, areAiFeaturesEnabled]);
};

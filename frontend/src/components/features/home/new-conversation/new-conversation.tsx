import { useTranslation } from "react-i18next";
import { SquarePlus as PlusIcon } from "#/components/brand/icons";
import { I18nKey } from "#/i18n/declaration";
import { CardTitle } from "#/ui/card-title";
import { Typography } from "#/ui/typography";
import { CreateConversationButton } from "./create-conversation-button";
import { Card } from "#/ui/card";

export function NewConversation() {
  const { t } = useTranslation();

  return (
    <Card>
      <CardTitle icon={<PlusIcon width={17} height={14} />}>
        {t(I18nKey.COMMON$START_FROM_SCRATCH)}
      </CardTitle>
      <Typography.Text>
        {t(I18nKey.HOME$NEW_PROJECT_DESCRIPTION)}
      </Typography.Text>
      <CreateConversationButton />
    </Card>
  );
}

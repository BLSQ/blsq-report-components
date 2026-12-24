import React, { useContext } from "react";

import FormDataContext from "./FormDataContext";
import { Button } from "@material-ui/core";
import LoadingSpinner from "../shared/LoadingSpinner";
import PluginRegistry from "../core/PluginRegistry";

const EditIasoFormButton = ({ formId, currentUserId, period, orgUnitId, iasoToken, dataSetId, iasoUrl }) => {
  const formDataContext = useContext(FormDataContext);
  const currentDataSetId = dataSetId ? dataSetId : formDataContext.dataSet.id;
  const [loading, setLoading] = React.useState(false);

  let iasoHost = iasoUrl || "https://iaso.bluesquare.org";
  let iasoConfig = PluginRegistry.extension("iaso.config");
  if (iasoConfig && iasoConfig.url) {
    iasoHost = iasoConfig.url;
  }

  const iasoEnketoUrl = `${iasoHost}/api/enketo/public_create_url/`;

  const handleClick = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        token: iasoToken,
        form_id: formId,
        period: period,
        external_user_id: currentUserId,
        external_org_unit_id: orgUnitId,
        to_export: "true",
        return_url: window.location.href,
      });
      const response = await fetch(`${iasoEnketoUrl}?${params}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${(await response.text()).slice(0, 300)}`);
      }
      const body = await response.json();
      if (!body.url) {
        throw new Error("no url in the response " + JSON.stringify(body).slice(0, 300));
      }
      // dhis2 >= 2.42 displays the apps in an iframe and enketo refuses to be framed (X-Frame-Options: deny)
      window.top.location.href = body.url;
    } catch (error) {
      alert("Sorry we can't contact iaso : " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const writable = formDataContext.isDataWritable(currentDataSetId);

  return (
    <Button
      color="secondary"
      title={"Edit in iaso : " + formId + "\n" + iasoHost}
      onClick={handleClick}
      disabled={loading || !writable}
    >
      {loading ? <LoadingSpinner></LoadingSpinner> : "Edit"}
    </Button>
  );
};

export default EditIasoFormButton;

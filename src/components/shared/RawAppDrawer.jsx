import React from "react";
import PropTypes from "prop-types";
import { useSelector, useDispatch } from "react-redux";

import { Divider, List, Drawer, makeStyles } from "@material-ui/core";

import IconButton from "@material-ui/core/IconButton";
import ChevronLeftIcon from "@material-ui/icons/ChevronLeft";

import ListItem from "@material-ui/core/ListItem";
import ListItemIcon from "@material-ui/core/ListItemIcon";
import ListItemText from "@material-ui/core/ListItemText";
import Dashboard from "@material-ui/icons/Dashboard";
import Refresh from "@material-ui/icons/Refresh";

import { withTranslation } from "react-i18next";
import ExtensionsComponent from "../core/ExtensionsComponent";
import { setIsOpenDrawer } from "../redux/actions/drawer";

const DefaultDrawerLinks = (props) => {
  return <span />;
};

export const drawerWidth = 240;

const styles = (theme) => ({
  drawerPaper: {
    position: "relative",
    width: drawerWidth,
  },
  drawerHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    padding: "8px 8px",
    ...theme.mixins.toolbar,
  },
});

const useStyles = makeStyles((theme) => styles(theme));
const RawAppDrawer = (props) => {
  const { drawerLinks, t } = props;
  const drawerOpen = useSelector((state) => state.drawer.isOpen);
  const period = useSelector((state) => state.period.current);
  const dispatch = useDispatch();
  const DrawerLinks = drawerLinks || DefaultDrawerLinks;
  const classes = useStyles();

  return (
    <Drawer
      variant="persistent"
      anchor="left"
      open={drawerOpen}
      className="no-print"
      classes={{
        paper: classes.drawerPaper,
      }}
    >
      <div className={classes.drawerHeader}>
        <IconButton onClick={() => dispatch(setIsOpenDrawer(false))}>
          <ChevronLeftIcon />
        </IconButton>
      </div>
      <Divider />
      <List onClick={() => dispatch(setIsOpenDrawer(false))}>
        <ListItem button component="a" href="/">
          <ListItemIcon>
            <Dashboard />
          </ListItemIcon>
          <ListItemText primary="Dashboard" />
        </ListItem>

        <Divider />
        <DrawerLinks period={period} {...props}/>
        <ExtensionsComponent extensionKey="core.drawerLinks" {...props} period={period}/>
        <Divider />
        {/* the data kept in memory, like the contracts, is loaded again with the page */}
        <ListItem button onClick={() => window.location.reload()}>
          <ListItemIcon>
            <Refresh />
          </ListItemIcon>
          <ListItemText primary={t("reload_data")} />
        </ListItem>
      </List>
    </Drawer>
  );
};

RawAppDrawer.defaultProps = {
  drawerLinks: null,
};

RawAppDrawer.propTypes = {
  drawerLinks: PropTypes.any,
};

export default withTranslation()(RawAppDrawer);

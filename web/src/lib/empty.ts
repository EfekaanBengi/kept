// Browser stand-in for Node's `fs`: Anchor's browser bundle only reaches it from
// NodeWallet, which the app never uses.
const empty = {};
export default empty;

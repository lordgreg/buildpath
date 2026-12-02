/** Local validation only. Production builds ignore the candidate flag. */
export const POE2_LOCAL_CANDIDATE =
  import.meta.env.DEV && import.meta.env.VITE_POE2_BETA_CANDIDATE === '1';

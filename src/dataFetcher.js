const axios = require('axios');

const API_URL = 'https://flash-api.xuangubao.com.cn/api/surge_stock/stocks?normal=true&uplimit=true';

async function fetchData() {
  try {
    const response = await axios.get(API_URL);
    return response.data;
  } catch (error) {
    console.error('Error fetching data:', error);
    return null;
  }
}

module.exports = { fetchData };
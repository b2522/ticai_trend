function processData(data) {
  if (!data || !data.data || !data.data.items) {
    return {};
  }
  
  const topics = {};
  
  data.data.items.forEach(item => {
    if (item[8] && Array.isArray(item[8])) {
      item[8].forEach(plate => {
        if (plate.name) {
          if (!topics[plate.name]) {
            topics[plate.name] = 0;
          }
          topics[plate.name]++;
        }
      });
    }
  });
  
  return topics;
}

module.exports = { processData };
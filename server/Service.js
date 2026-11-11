import axios from 'axios';
import {Alert} from 'react-native';

export const fetchApi = async (
  url,
  method,
  body,
  statusCode,
  token,
  loader = false,
) => {
  try {
    const headers = {};
    const result = {
      token: null,
      success: false,
      responseBody: null,
      error: null,
    };
    if (token) {
      headers['x-auth'] = token;
    }
    var status = 0;
    console.log('fetch api calling is', url, body);
    const respons = await axios
      .post(url, body)
      .then(function (response) {
        // console.log("response ", response);
        status = response.status;
        if (status === statusCode) {
          result.success = true;
          result.responseBody = response.data;
          // console.log("result is", result);
        } else {
          console.log('login res', response);
        }
      })
      .catch(function (error) {
        // console.log("mmm", error.response.data);
        let returnError = error.response.data;
        result.error = returnError;
        console.log(error);
      });
    return result;
  } catch (error) {
    console.log('data register', error);
    return error;
  }
};

export const fetchService = async (url, method, token) => {
  try {
    console.log('api');
    let response = await fetch(url, {
      method: method,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
      },
    });
    console.log('api response for product', response);
    let responseJson = await response.json();
    console.log(responseJson);
    return responseJson;
  } catch (error) {
    Alert.alert('Error', 'Something went wrong', error);
    console.log('Error in retrieving userinfo from Auth0: ' + error);
    return error;
  }
};
